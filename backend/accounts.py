"""Local email accounts for installations without the optional Supabase settings."""

import hashlib
import secrets
import sqlite3
from threading import BoundedSemaphore
from uuid import uuid4

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field, SecretStr

from .store import config, database

router = APIRouter(prefix="/api/account")
COOKIE = "sr_session"
LIMIT = 12 * 60 * 60
slots = BoundedSemaphore(2)


class Credentials(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: str = Field(min_length=3, max_length=254, pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
    password: SecretStr = Field(min_length=8, max_length=128)


def local_enabled():
    return not any(config())


def connection():
    db = database()
    db.execute(
        "CREATE TABLE IF NOT EXISTS local_accounts(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,salt BLOB NOT NULL,password_hash BLOB NOT NULL)"
    )
    db.execute(
        "CREATE TABLE IF NOT EXISTS local_sessions(digest BLOB PRIMARY KEY,owner TEXT NOT NULL,expires INTEGER NOT NULL)"
    )
    db.execute(
        "CREATE TABLE IF NOT EXISTS local_attempts(address TEXT PRIMARY KEY,since INTEGER NOT NULL,attempts INTEGER NOT NULL)"
    )
    return db


def lookup_session(request: Request):
    raw = request.cookies.get(COOKIE)
    if not raw or not local_enabled():
        return None
    with connection() as db:
        row = db.execute(
            "SELECT a.id,a.email FROM local_accounts a JOIN local_sessions s ON a.id=s.owner WHERE s.digest=? AND s.expires>unixepoch()",
            (hashlib.sha256(raw.encode()).digest(),),
        ).fetchone()
    return dict(id=row[0], email=row[1]) if row else None


def check_request(request: Request):
    if not local_enabled():
        raise HTTPException(403, "Use the configured cloud account provider.")
    if (
        request.headers.get("x-siterelay") != "workspace"
        or request.headers.get("sec-fetch-site") == "cross-site"
    ):
        raise HTTPException(403, "Open the sign-in page on this server.")


def issue(request: Request, response: Response, details: Credentials, create: bool):
    check_request(request)
    email = details.email.casefold()
    address = request.client.host if request.client else "local"
    with connection() as db:
        db.execute("DELETE FROM local_attempts WHERE since<=unixepoch()-60")
        db.execute(
            "INSERT INTO local_attempts VALUES(?,unixepoch(),1) ON CONFLICT(address) DO UPDATE SET attempts=attempts+1",
            (address,),
        )
        attempts = db.execute(
            "SELECT attempts FROM local_attempts WHERE address=?", (address,)
        ).fetchone()[0]
        row = db.execute(
            "SELECT id,salt,password_hash FROM local_accounts WHERE email=?", (email,)
        ).fetchone()
    if attempts > 20 or not slots.acquire(blocking=False):
        raise HTTPException(429, "Too many sign-in attempts. Try again in a minute.")
    try:
        salt = row[1] if row and not create else secrets.token_bytes(16)
        key = hashlib.scrypt(
            details.password.get_secret_value().encode(),
            salt=salt,
            n=32768,
            r=8,
            p=3,
            maxmem=64 * 1024 * 1024,
        )
    finally:
        slots.release()
    token = secrets.token_urlsafe(32)
    old = request.cookies.get(COOKIE)
    with connection() as db:
        if create:
            owner = str(uuid4())
            try:
                db.execute("INSERT INTO local_accounts VALUES(?,?,?,?)", (owner, email, salt, key))
            except sqlite3.IntegrityError as exc:
                raise HTTPException(409, "Could not register that email. Try signing in.") from exc
        else:
            if not row or not secrets.compare_digest(row[2], key):
                raise HTTPException(401, "Check the email and password and try again.")
            owner = row[0]
        db.execute("DELETE FROM local_sessions WHERE expires<=unixepoch()")
        if old:
            db.execute(
                "DELETE FROM local_sessions WHERE digest=?", (hashlib.sha256(old.encode()).digest(),)
            )
        db.execute(
            "INSERT INTO local_sessions VALUES(?,?,unixepoch()+?)",
            (hashlib.sha256(token.encode()).digest(), owner, LIMIT),
        )
    response.set_cookie(
        COOKIE,
        token,
        max_age=LIMIT,
        httponly=True,
        secure=request.url.scheme == "https",
        samesite="strict",
        path="/api",
    )
    return {"user": dict(id=owner, email=email)}


@router.post("/register")
def register(request: Request, response: Response, details: Credentials):
    return issue(request, response, details, True)


@router.post("/login")
def login(request: Request, response: Response, details: Credentials):
    return issue(request, response, details, False)


@router.get("/session")
def session(request: Request):
    return {"user": lookup_session(request)}


@router.post("/logout")
def logout(request: Request, response: Response):
    check_request(request)
    token = request.cookies.get(COOKIE)
    if token:
        with connection() as db:
            db.execute(
                "DELETE FROM local_sessions WHERE digest=?", (hashlib.sha256(token.encode()).digest(),)
            )
    response.delete_cookie(COOKIE, path="/api")
    return {"signed_out": True}
