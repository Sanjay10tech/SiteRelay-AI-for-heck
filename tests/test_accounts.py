"""Local sign-in, session lifecycle and workspaces without a cloud provider."""

from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.store import database


@pytest.fixture
def account(tmp_path, monkeypatch):
    monkeypatch.setenv("DEMO_DB", str(tmp_path / "accounts.db"))
    for key in ("SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"):
        monkeypatch.delenv(key, raising=False)
    return TestClient(app, headers={"x-siterelay": "workspace"})


login = {"email": "Manager@example.test", "password": "Sample password 123"}
session = "/api/account/session"
register = "/api/account/register"
signin = "/api/account/login"


def test_account_workspace_and_logout(account):
    assert account.get(session).json() == {"user": None}
    response = account.post(register, json=login)
    assert response.status_code == 200, response.text
    assert "httponly" in response.headers["set-cookie"].lower()
    assert "samesite=strict" in response.headers["set-cookie"].lower()
    user = response.json()["user"]
    assert user["email"] == login["email"].lower()
    old = account.cookies.get("sr_session")
    assert account.get(session).json()["user"] == user
    headers = {"x-siterelay-user": user["id"]}
    assert account.get("/api/state", headers=headers).json()["sites"] == []
    data = {
        "version": 0,
        "change": {"action": "site", "name": "Private Works", "area": "Rau", "distances": {}},
    }
    change = account.post("/api/change", json=data, headers=headers)
    assert change.status_code == 200, change.text
    assert change.json()["sites"][0]["name"] == "Private Works"
    assert "Private Works" not in account.get("/api/state", headers={"x-demo-id": user["id"]}).text
    assert account.get("/api/state", headers={"x-siterelay-user": str(uuid4())}).status_code == 401
    assert account.post("/api/account/logout").status_code == 200
    assert account.get("/api/state", headers=headers).status_code == 401
    assert account.get(session, headers={"cookie": "sr_session=" + old}).json()["user"] is None
    assert account.post(signin, json={**login, "password": "Wrong password"}).status_code == 401
    other = account.post(register, json={**login, "email": "second@example.test"}).json()["user"]
    assert account.get("/api/state", headers=headers).status_code == 401
    assert account.get("/api/state", headers={"x-siterelay-user": other["id"]}).json()["sites"] == []
    assert account.post(signin, json=login).json()["user"] == user
    assert "Private Works" in account.get("/api/state", headers=headers).text
    with database() as db:
        db.execute("UPDATE local_sessions SET expires=0")
    assert account.get("/api/state", headers=headers).status_code == 401


def test_account_checks(account, monkeypatch):
    assert account.post(register, json={**login, "email": "bad"}).status_code == 422
    assert account.post(register, json={**login, "password": "short"}).status_code == 422
    assert account.post(signin, json=login, headers={"sec-fetch-site": "cross-site"}).status_code == 403
    assert TestClient(app).post(register, json=login).status_code == 403
    assert account.post(register, json=login).status_code == 200
    assert account.post(register, json={**login, "email": login["email"].lower()}).status_code == 409
    monkeypatch.setenv("SUPABASE_URL", "https://example.invalid")
    assert account.get(session).json()["user"] is None
    assert account.post(signin, json=login).status_code == 403
