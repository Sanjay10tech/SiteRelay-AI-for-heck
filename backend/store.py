"""Independent workspaces for guests, local accounts and Supabase users."""

import json
import os
import sqlite3
from pathlib import Path
from uuid import UUID

import httpx
from fastapi import HTTPException, Request

from .demo import workspace


def config():
    return (
        os.environ.get("SUPABASE_URL", "").rstrip("/"),
        os.environ.get("SUPABASE_ANON_KEY", ""),
        os.environ.get("SUPABASE_SERVICE_ROLE_KEY", ""),
    )


def database():
    db_file = Path(os.getenv("DEMO_DB", "siterelay.db"))
    db_file.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(db_file, timeout=5)
    db.execute(
        "CREATE TABLE IF NOT EXISTS workspaces (id TEXT PRIMARY KEY, version INTEGER, body TEXT, touched INTEGER)"
    )
    return db


def cloud(method, path, **kwargs):
    url, _, key = config()
    headers = {"apikey": key, "Authorization": f"Bearer {key}", "Prefer": "return=representation"}
    try:
        response = httpx.request(method, f"{url}/rest/v1/{path}", headers=headers, timeout=10, **kwargs)
        response.raise_for_status()
        return response.json()
    except (httpx.HTTPError, ValueError) as exc:
        raise HTTPException(503, "Supabase unavailable. Check your schema and server settings.") from exc


class Store:
    local = False

    def __init__(self, request: Request):
        auth = request.headers.get("authorization")
        claimed = request.headers.get("x-siterelay-user")
        if claimed:
            from .accounts import lookup_session

            user = lookup_session(request)
            if (
                not user
                or claimed != user["id"]
                or request.headers.get("sec-fetch-site") == "cross-site"
            ):
                raise HTTPException(401, "This session ended. Please sign in again.")
            self.owner = "local:" + user["id"]
            self.local = True
            self.demo = False
            return
        self.demo = not auth
        if self.demo:
            try:
                self.owner = str(UUID(request.headers.get("x-demo-id", "")))
            except ValueError as exc:
                raise HTTPException(401, "A demo session ID is required.") from exc
            return
        url, key, admin = config()
        if not all((url, key, admin)) or not auth.startswith("Bearer "):
            raise HTTPException(401, "Supabase login is unavailable.")
        try:
            user = httpx.get(
                f"{url}/auth/v1/user", headers={"apikey": key, "Authorization": auth}, timeout=10
            )
            if user.status_code in (401, 403):
                raise HTTPException(401, "Your session has expired. Sign in again.")
            user.raise_for_status()
            self.owner = str(UUID(user.json()["id"]))
        except (httpx.HTTPError, ValueError, KeyError) as exc:
            raise HTTPException(503, "Unable to verify the session.") from exc

    @classmethod
    def from_signed_event(cls, owner: UUID, demo: bool):
        """Use only after verifying a Stripe webhook for this application."""
        instance = cls.__new__(cls)
        instance.owner = str(owner)
        instance.demo = demo
        return instance

    @property
    def cloud_allowed(self):
        return not self.local and (not self.demo or os.getenv("ALLOW_DEMO_CLOUD") == "true")

    def read(self):
        if self.demo or self.local:
            with database() as db:
                db.execute(
                    "DELETE FROM workspaces WHERE id NOT LIKE 'local:%' AND touched < unixepoch()-604800"
                )
                row = db.execute(
                    "SELECT version, body FROM workspaces WHERE id=?", (self.owner,)
                ).fetchone()
            return (row[0], json.loads(row[1])) if row else (0, workspace(self.demo))
        rows = cloud("GET", "workspaces", params={"owner": f"eq.{self.owner}", "select": "version,body"})
        return (rows[0]["version"], rows[0]["body"]) if rows else (0, workspace(False))

    def save(self, version, body):
        if self.demo or self.local:
            with database() as db:
                if version == 0:
                    result = db.execute(
                        "INSERT OR IGNORE INTO workspaces VALUES (?,1,?,unixepoch())",
                        (self.owner, json.dumps(body)),
                    )
                else:
                    result = db.execute(
                        "UPDATE workspaces SET version=version+1,body=?,touched=unixepoch() "
                        "WHERE id=? AND version=?",
                        (json.dumps(body), self.owner, version),
                    )
                success = result.rowcount == 1
        elif version == 0:
            success = cloud("POST", "workspaces", json={"owner": self.owner, "version": 1, "body": body})
        else:
            success = cloud(
                "PATCH",
                "workspaces",
                params={"owner": f"eq.{self.owner}", "version": f"eq.{version}"},
                json={"version": version + 1, "body": body},
            )
        if not success:
            raise HTTPException(
                409, "Another tab updated this workspace. Refresh and review your changes."
            )
