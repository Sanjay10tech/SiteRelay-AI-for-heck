from shutil import which
from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from backend import main
from backend.main import app


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("DEMO_DB", str(tmp_path / "demo.db"))
    for key in ("ALLOW_DEMO_CLOUD", "SUPABASE_URL", "STRIPE_SECRET_KEY", "ANTHROPIC_API_KEY"):
        monkeypatch.delenv(key, raising=False)
    return TestClient(app, headers={"x-demo-id": str(uuid4())})


def test_session_isolation_guard_and_stale_state(client):
    assert TestClient(app).get("/api/state").status_code == 401
    assert client.get("/api/state", headers={"authorization": "Bearer wrong"}).status_code == 401
    change = {"version": 0, "change": {"action": "rates", "fee": 90, "rate": 4}}
    assert client.post("/api/preview", json=change["change"]).status_code == 200
    assert client.get("/api/state").json()["fee"] == 450
    assert client.post("/api/change", json=change).json()["fee"] == 90
    assert client.post("/api/change", json=change).status_code == 409
    assert client.get("/api/state", headers={"x-demo-id": str(uuid4())}).json()["fee"] == 450
    assert client.get("/api/state").json()["version"] == 1


def test_scan_and_review(client):
    if not which("tesseract"):
        pytest.skip("Tesseract required")
    result = client.post(
        "/api/extract", files={"photo": ("demo.png", client.get("/api/sample.png").content)}
    ).json()
    assert result["reference"] == "SR-2048"
    assert [r["qty"] for r in result["lines"]] == [25, 40, 18]
    assert client.get("/api/state").json()["version"] == 0
    data = dict(
        action="delivery", reference=result["reference"], site="oak", lines=[dict(item="cem", qty=25)]
    )
    assert (
        client.post("/api/change", json=dict(version=0, change=data)).json()["rows"][0]["on_hand"] == 345
    )
    assert client.post("/api/change", json=dict(version=1, change=data)).status_code == 422


def test_uncertain_scans_and_cloud_opt_in(client):
    res = client.post("/api/extract", data={"text": "सीमेंट २५ बोरी\nVitrified tiles 18 boxes"})
    assert [(i["item"], i["qty"]) for i in res.json()["lines"]] == [("", 25), ("", 18)]
    assert client.post("/api/extract", data={"text": "message", "use_claude": "true"}).status_code == 403
    assert client.post("/api/extract", files={"photo": ("bad.png", b"bad")}).status_code in (422, 503)
    assert client.post("/api/checkout", json={"order": "any"}).status_code == 403


def test_invalid_stock_rejected_without_mutation(client):
    row = dict(action="stock", site="oak", item="cem", target=5, reserve=0, on_hand=10, blocked=11)
    for item in (row, {**row, "target": -5}, {**row, "site": "unknown"}, {**row, "on_hand": 12.5}):
        assert client.post("/api/change", json=dict(version=0, change=item)).status_code == 422
    assert client.get("/api/state").json()["version"] == 0


def test_checkout_amount_and_verified_return(client, monkeypatch):
    state = client.get("/api/state").json()
    offer = state["plan"]["transfers"][0]
    change = {key: offer[key] for key in ("item", "qty", "source", "destination")}
    for action in ("approve", "dispatch", "receive"):
        state = client.post(
            "/api/change", json={"version": state["version"], "change": {"action": action, **change}}
        ).json()
        change = {"order": state["orders"][0]["id"]}
    monkeypatch.setenv("APP_URL", "http://localhost:8000")
    monkeypatch.setenv("ALLOW_DEMO_CLOUD", "true")
    monkeypatch.setenv("STRIPE_SECRET_KEY", "sk_live_disabled")
    assert client.post("/api/checkout", json=change).status_code == 403
    receipt = SimpleNamespace(
        amount_total=1,
        payment_status="paid",
        currency="inr",
        livemode=False,
        client_reference_id=client.headers["x-demo-id"],
        metadata={**change, "product": "siterelay", "scope": "demo"},
    )

    def create(data):
        assert data["line_items"][0]["price_data"]["unit_amount"] == offer["freight"] * 100
        return SimpleNamespace(url="https://example.invalid")

    monkeypatch.setattr(
        main, "stripe_client", lambda s: SimpleNamespace(create=create, retrieve=lambda x: receipt)
    )
    assert client.post("/api/checkout", json=change).status_code == 200
    verify = {"session": "cs_test_mock"}
    assert client.post("/api/verify", json=verify).status_code == 422
    receipt.amount_total = offer["freight"] * 100
    assert client.post("/api/verify", json=verify).json()["verified"]
    assert client.post("/api/verify", json=verify).json()["verified"]
    assert client.get("/api/state").json()["version"] == 4


def test_site_message_never_writes_until_confirmed(client):
    result = client.post("/api/message", json={"text": "Parkview Villas, TMT steel. खराब १८"}).json()
    assert result["before"]["blocked"] == 8
    assert result["change"]["blocked"] == 18
    assert result["plan"]["savings"] == 153162 - 7200
    assert client.get("/api/state").json()["version"] == 0
    assert (
        client.post("/api/change", json=dict(version=0, change=result["change"])).json()["plan"]
        == result["plan"]
    )
    for bad in [
        "Unknown Tower stock 55",
        "Parkview Villas TMT steel stock -22",
        "Parkview Villas TMT steel damaged 9.5",
        "Skyline Plaza Vitrified tiles stock 20",
    ]:
        assert client.post("/api/message", json={"text": bad}).status_code == 422


def test_claude_proposals_are_validated(client, monkeypatch):
    monkeypatch.setenv("ALLOW_DEMO_CLOUD", "true")
    proposed = {"site": "oak", "item": "cem", "counts": {"target": 777}}
    monkeypatch.setattr(main.intake, "ask_claude", lambda *args: proposed)
    payload = {"text": "Oakwood Heights OPC cement target 25", "use_claude": True}
    assert client.post("/api/message", json=payload).status_code == 422
    proposed["counts"]["target"] = 25
    assert client.post("/api/message", json=payload).json()["change"]["target"] == 25
    assert client.get("/api/state").json()["version"] == 0


def test_signed_checkout_webhook_and_replay(client, monkeypatch):
    import hashlib
    import hmac
    import json
    import time

    monkeypatch.setenv("STRIPE_SECRET_KEY", "sk_test_placeholder")
    monkeypatch.setenv("ALLOW_DEMO_CLOUD", "true")
    monkeypatch.setenv("APP_URL", "http://localhost:8000")
    secret = "local-test-only"
    monkeypatch.setenv("STRIPE_WEBHOOK_SECRET", secret)
    next_step = dict(item="bar", source="park", destination="city", qty=80)
    for version, action in enumerate(["approve", "dispatch", "receive"]):
        s = client.post(
            "/api/change", json={"version": version, "change": dict(action=action, **next_step)}
        ).json()
        order = s["orders"][0]
        next_step = dict(order=order["id"])
    session = {
        "object": "checkout.session",
        "id": "cs_test_fixture",
        "payment_status": "paid",
        "livemode": False,
        "amount_total": order["freight"] * 100,
        "currency": "inr",
        "client_reference_id": client.headers["x-demo-id"],
        "metadata": {"order": order["id"], "scope": "demo", "product": "siterelay"},
    }
    data = json.dumps(
        {
            "object": "event",
            "id": "evt_mock",
            "livemode": False,
            "type": "checkout.session.completed",
            "data": {"object": session},
        }
    )
    hook = "/api/stripe/webhook"
    assert client.post(hook, content=data).status_code == 400
    now = int(time.time())
    sig = hmac.new(secret.encode(), f"{now}.{data}".encode(), hashlib.sha256).hexdigest()
    for _ in range(2):
        response = client.post(hook, content=data, headers={"stripe-signature": f"t={now},v1={sig}"})
        assert response.json()["verified"]
    new = client.get("/api/state").json()
    assert new["version"] == 4 and new["orders"][0]["paid"]


def test_private_cloud_uses_verified_owner_and_version(client, monkeypatch):
    from backend import store

    owner = str(uuid4())
    monkeypatch.setenv("SUPABASE_URL", "https://example.invalid")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", "server-only")
    monkeypatch.setenv("SUPABASE_ANON_KEY", "public")
    headers = {"authorization": "Bearer fixture"}
    records = []

    def get_user(url, headers, **kwargs):
        assert headers["Authorization"] == "Bearer fixture" and headers["apikey"] == "public"
        return SimpleNamespace(
            status_code=200, raise_for_status=lambda: None, json=lambda: {"id": owner}
        )

    def db(method, path, **kwargs):
        assert path == "workspaces"
        if method == "GET":
            assert kwargs["params"]["owner"] == "eq." + owner
        if method == "POST":
            assert kwargs["json"]["owner"] == owner
            records.append(kwargs["json"])
        if method == "PATCH":
            assert kwargs["params"] == {"owner": "eq." + owner, "version": "eq.1"}
            records[0].update(kwargs["json"])
        return records

    monkeypatch.setattr(store.httpx, "get", get_user)
    monkeypatch.setattr(store, "cloud", db)
    assert "server-only" not in client.get("/api/config").text
    start = client.get("/api/state", headers=headers).json()
    assert not start["demo"] and not start["sites"]
    for v in range(2):
        response = client.post(
            "/api/change",
            headers=headers,
            json={"version": v, "change": {"action": "rates", "rate": 45, "fee": v + 10}},
        )
        assert response.json()["version"] == v + 1
    assert client.get("/api/state", headers=headers).json()["fee"] == 11
    assert client.get("/api/state").json()["fee"] == 450


def test_scenario_only_simulates(client):
    before = client.get("/api/state").json()
    params = dict(site="park", item="bar", rate=48, blocked=18, version=0)
    p = client.post("/api/scenario", json=params).json()
    assert p["savings"] == 145962
    assert next(t["qty"] for t in p["transfers"] if t["item"] == "bar") == 70
    assert not client.post("/api/scenario", json={**params, "rate": 8000}).json()["transfers"]
    for invalid in [dict(blocked=240), dict(site="unknown"), dict(rate=-1)]:
        assert client.post("/api/scenario", json={**params, **invalid}).status_code == 422
    assert client.post("/api/scenario", json={**params, "version": 1}).status_code == 409
    assert client.get("/api/state").json() == before
