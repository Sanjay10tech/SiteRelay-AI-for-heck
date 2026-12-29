"""Field tools with temporary workspaces, no real uploads or paid services."""

import base64
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from backend import intake, vision
from backend.main import app


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("DEMO_DB", str(tmp_path / "fresh.db"))
    monkeypatch.delenv("ALLOW_DEMO_CLOUD", raising=False)
    return TestClient(app, headers={"x-demo-id": str(uuid4())})


def read(c):
    return c.get("/api/state").json()


def edit(c, action, expected=200, **values):
    resp = c.post(
        "/api/change", json=dict(version=read(c)["version"], change=dict(action=action, **values))
    )
    assert resp.status_code == expected, resp.text[:280]
    return resp.json()


def send(c):
    order = edit(c, "approve", source="park", destination="city", item="bar", qty=80)["orders"][0]["id"]
    edit(c, "dispatch", order=order)
    return order


@pytest.mark.parametrize("kind", ["pipe", "cement"])
def test_photo_count_and_rejection(client, kind):
    raw = vision.sample(kind)
    files = {"photo": ("target.png", raw)}
    data = client.post("/api/count", data={"kind": kind}, files=files).json()
    assert len(data["points"]) == 12 and data["image"].startswith("data:image/jpeg;")
    assert (
        client.post("/api/count", data={"kind": kind, "use_claude": "true"}, files=files).status_code
        == 403
    )
    assert (
        client.post("/api/count", data={"kind": kind}, files={"photo": ("empty", b"abc")}).status_code
        == 422
    )
    assert read(client)["version"] == 0
    assert vision.detect(Image.new("RGB", (600, 400), "white"), kind) == []


def test_qr_isolation_and_short_delivery(client):
    oid = send(client)
    assert "qr_token" not in read(client)["orders"][0]

    def onhand():
        return next(
            r["on_hand"] for r in read(client)["stock"] if r["item"] == "bar" and r["site"] == "city"
        )

    image = client.post("/api/qr", json={"order": oid}).json()["image"]
    raw = base64.b64decode(image.split(",")[1])
    files = {"photo": ("qr.png", raw)}
    other = TestClient(app, headers={"x-demo-id": str(uuid4())})
    assert other.post("/api/scan-qr", files=files).status_code == 422
    assert onhand() == 45
    proof = client.post("/api/scan-qr", files=files).json()["proof"]
    edit(client, "receive", 422, order=oid, proof="bad", actual=70)
    edit(client, "receive", 422, order=oid, proof=proof, actual=81)
    review = edit(client, "receive", order=oid, proof=proof, actual=70)["orders"][0]
    assert review["verified_by"] == "QR" and review["status"] == "review"
    assert review["short_at_receipt"] == 10 and onhand() == 115
    assert client.post("/api/scan-qr", files=files).status_code == 422
    edit(client, "receive", 422, order=oid, actual=70)
    edit(client, "resolve", 422, order=oid, recovered=11, note="Counted")
    done = edit(client, "resolve", order=oid, recovered=6, note="Recount at gate")["orders"][0]
    assert done["lost"] == 4 and done["savings"] == 76 * 720 - 1170 and onhand() == 121
    edit(client, "resolve", 422, order=oid, recovered=4, note="Retry")


def test_return_trip_capacity_tariff_and_order(client):
    p = read(client)["pairs"][0]
    a, b = p["outbound"], p["back"]
    data = dict(
        source=a["source"],
        destination=a["destination"],
        outbound=a["item"],
        back=b["item"],
        compatible=True,
    )
    edit(client, "pair", 422, rate=49, **data)
    out, back = edit(client, "pair", rate=24, **data)["orders"]
    assert back["discount"] == 432 and back["freight"] == 882
    assert read(client)["pairs"] == []
    edit(client, "dispatch", 422, order=back["id"])
    for order in [out, back]:
        edit(client, "dispatch", order=order["id"])
        edit(client, "receive", order=order["id"])
    assert all(x["status"] == "received" for x in read(client)["orders"])


def test_cancel_pair_releases_both(client):
    out = edit(
        client,
        "pair",
        source="sky",
        destination="park",
        outbound="tile",
        back="pipe",
        compatible=True,
        rate=30,
    )["orders"][0]
    data = edit(client, "cancel", order=out["id"])
    assert all(t["status"] == "cancelled" for t in data["orders"])
    assert len(data["pairs"]) == 1


def test_demand_and_suppliers(client):
    result = edit(client, "usage", site="city", item="sand", days=[1, 1, 3], lead=5, task="Pour")
    x = next(f for f in result["forecasts"] if f["site"] == "city")
    assert (x["daily"], x["available"], x["delay"], x["gap"]) == (2, 7, 2, 3)
    assert result["rows"][10]["on_hand"] == 8
    no_demand = edit(client, "usage", site="city", item="sand", days=[0, 0, 0], lead=2, task="Pause")
    assert next(f for f in no_demand["forecasts"] if f["site"] == "city")["cover"] is None
    for price in [1210, 1200]:
        data = edit(
            client,
            "supplier",
            site="city",
            item="sand",
            supplier="Test",
            price=price,
            freight=100,
            lead=1,
        )
    assert len(data["quotes"]) == 4
    ans = client.post("/api/ask", json={"text": "Cheapest supplier for sand?"}).json()
    assert "Test" in ans["lines"][0] and "₹9,700" in ans["lines"][0]


def test_bill_similarity_price_and_subtotal(client):
    data = dict(
        action="delivery", site="oak", reference="AB/102", lines=[dict(item="cem", qty=25, price=390)]
    )
    edit(client, **data)
    data["reference"] = "ab-102"
    assert client.post("/api/bill-check", json=data).json()["duplicate"]
    edit(client, expected=422, reviewed=True, **data)
    data.update(reference="New-03", subtotal=2000, lines=[dict(item="cem", qty=25, price=700)])
    assert len(client.post("/api/bill-check", json=data).json()["alerts"]) == 3
    edit(client, expected=422, **data)
    assert read(client)["version"] == 1
    assert len(edit(client, reviewed=True, **data)["bills"]) == 2


def test_local_manager_and_hindi_report(client):
    report = client.post("/api/message", json={"text": "पार्कव्यू विला टीएमटी स्टील खराब अठारह"}).json()
    assert report["change"]["blocked"] == 18

    def ask(q):
        return client.post("/api/ask", json={"text": q}).json()

    assert "₹1,53,162" in ask("कितनी बचत होगी?")["title"]
    assert "238" in ask("पार्कव्यू में कितना स्टील है")["lines"][0]
    assert ask("which jobs risk delays?")["target"] == "forecast"
    assert ask("what returns can we book?")["target"] == "returns"
    assert read(client)["version"] == 0


def test_model_output_is_bounded(client, monkeypatch):
    monkeypatch.setenv("ALLOW_DEMO_CLOUD", "true")
    monkeypatch.setattr(intake, "ask_claude", lambda *args: {"points": [[-1, 3]]})
    resp = client.post(
        "/api/count",
        data={"kind": "pipe", "use_claude": "true"},
        files={"photo": ("target.png", vision.sample("pipe"))},
    )
    assert resp.status_code == 502
    monkeypatch.setattr(intake, "ask_claude", lambda *args: {"intent": "saving", "amount": 42})
    resp = client.post("/api/ask", json={"text": "Explain benefit", "use_claude": True})
    assert "₹1,53,162" in resp.json()["title"]


def test_stock_decrease_is_reviewable(client):
    data = edit(client, "stock", site="park", item="bar", target=140, reserve=10, blocked=8, on_hand=230)
    alert = data["reductions"][0]
    assert alert["qty"] == 8 and alert["value"] == 5760
    reviewed = edit(client, "reconcile", entry=alert["id"], note="Used by crew")
    assert reviewed["reductions"] == [] and reviewed["rows"][2]["on_hand"] == 230
    edit(client, "reconcile", 422, entry=alert["id"], note="Already counted")


def test_trend_backtest(client):
    x = edit(client, "usage", site="city", item="sand", days=[1, 2, 3, 4, 5, 6, 7], lead=3, task="Pour")
    forecast = next(f for f in x["forecasts"] if f["site"] == "city")
    assert forecast["daily"] == 8 and forecast["method"] == "Linear trend"
    assert forecast["week"] == 56 and forecast["gap"] == 17
