"""Serve the React app and its same-origin API."""

import os
from datetime import datetime, timezone
from pathlib import Path
from shutil import which
from typing import Annotated
from uuid import UUID, uuid4

import stripe
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, Response, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import Field
from starlette.concurrency import run_in_threadpool

from . import accounts, insights, intake, vision
from .changes import Change, Count, Delivery, Input, Label, Rates, Stock, apply
from .planner import balances, plan
from .store import Store, config

load_dotenv()
app = FastAPI(title="SiteRelay", version="1.0.0")
app.include_router(accounts.router)
Current = Annotated[Store, Depends(Store)]


@app.middleware("http")
async def cache_policy(request, call_next):
    response = await call_next(request)
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response


@app.exception_handler(RequestValidationError)
async def invalid_input(request, exc):
    first = exc.errors()[0]
    return JSONResponse({"detail": f"{first['loc'][-1]} · {first['msg']}"}, status_code=422)


@app.exception_handler(TimeoutError)
async def timed_out(request, exc):
    return JSONResponse({"detail": str(exc)}, status_code=503)


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/config")
def settings():
    url, anon, service = config()
    return {
        "supabase": {"url": url, "key": anon} if all((url, anon, service)) else None,
        "ocr": bool(which("tesseract")),
        "local_auth": accounts.local_enabled(),
    }


def can_pay(store):
    return bool(
        store.cloud_allowed
        and os.getenv("STRIPE_SECRET_KEY", "").startswith("sk_test_")
        and os.getenv("APP_URL")
    )


def response(store, version, state):
    rows = balances(state)
    quote = plan(state)
    return {
        **state,
        "orders": [
            {**{k: v for k, v in t.items() if k != "qr_token"}, "has_qr": bool(t.get("qr_token"))}
            for t in state["orders"]
        ],
        "forecasts": insights.forecasts(state, rows),
        "pairs": insights.return_pairs(quote),
        "version": version,
        "demo": store.demo,
        "rows": rows,
        "plan": quote,
        "stripe": can_pay(store),
        "claude": bool(
            store.cloud_allowed and os.getenv("ANTHROPIC_API_KEY") and os.getenv("ANTHROPIC_MODEL")
        ),
    }


@app.get("/api/state")
def read(store: Current):
    return response(store, *store.read())


@app.post("/api/change")
def update(payload: Change, store: Current):
    version, state = store.read()
    if version != payload.version:
        raise HTTPException(409, "This page is out of date. Refresh before trying again.")
    try:
        state = apply(state, payload.change, store.demo)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    result = response(store, version + 1, state)
    store.save(version, state)
    return result


@app.post("/api/preview")
def preview(rates: Rates, store: Current):
    _, state = store.read()
    return plan({**state, "fee": rates.fee, "rate": rates.rate})


class Scenario(Input):
    version: Count
    rate: Count
    site: Label | None = None
    item: Label | None = None
    blocked: Count = 0


@app.post("/api/scenario")
def scenario(proposal: Scenario, store: Current):
    """Recalculate a proposed change against a private in-memory copy."""
    version, state = store.read()
    if version != proposal.version:
        raise HTTPException(409, "Your inventory has changed. Refresh for a new estimate.")
    if proposal.site or proposal.item or proposal.blocked:
        row = next(
            (r for r in state["stock"] if (r["item"], r["site"]) == (proposal.item, proposal.site)), None
        )
        if not row:
            raise HTTPException(422, "Choose an existing stock entry.")
        draft = {**row, "action": "stock", "blocked": proposal.blocked}
        try:
            apply(state, Stock(**draft), store.demo)
        except ValueError as exc:
            raise HTTPException(422, str(exc)) from exc
    return plan({**state, "rate": proposal.rate})


@app.get("/api/sample.png")
def sample():
    return Response(intake.sample(), media_type="image/png")


@app.post("/api/extract")
def extract(
    store: Current,
    photo: UploadFile | None = File(None),
    text: str = Form("", max_length=10000),
    use_claude: bool = Form(False),
):
    if photo:
        raw = photo.file.read(8_000_001)
        if len(raw) > 8_000_000:
            raise HTTPException(413, "Upload a photo smaller than 8 MB.")
        text = intake.ocr(raw)
    if not text.strip():
        raise HTTPException(422, "No readable text. Try a sharper photo or paste the text.")
    _, state = store.read()
    if use_claude and not store.cloud_allowed:
        raise HTTPException(403, "Cloud extraction is disabled for demo users.")
    fn = intake.claude if use_claude else intake.parse
    return {
        "text": text,
        "method": "Claude" if use_claude else "Local parser",
        **fn(text, state["catalog"]),
    }


class Message(Input):
    text: str = Field(min_length=2, max_length=2000)
    use_claude: bool = False


@app.post("/api/message")
def message(payload: Message, store: Current):
    if payload.use_claude and not store.cloud_allowed:
        raise HTTPException(403, "Cloud analysis is disabled for demo users.")
    version, state = store.read()
    try:
        before, update = intake.site_message(payload.text, state, payload.use_claude)
        draft = apply(state, Stock(**update), store.demo)
        return {"version": version, "before": before, "change": update, "plan": plan(draft)}
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


@app.post("/api/ask")
def ask(payload: Message, store: Current):
    if payload.use_claude and not store.cloud_allowed:
        raise HTTPException(403, "Cloud questions are disabled in this demo.")
    _, state = store.read()
    return insights.answer(state, balances(state), plan(state), payload.text, payload.use_claude)


@app.post("/api/bill-check")
def audit(payload: Delivery, store: Current):
    _, state = store.read()
    try:
        return insights.check_bill(
            state,
            payload.reference,
            payload.site,
            [r.model_dump() for r in payload.lines],
            payload.subtotal,
        )
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


@app.get("/api/target/{kind}")
def target(kind: vision.Kind):
    return Response(vision.sample(kind), media_type="image/png")


@app.post("/api/count")
def count_photo(
    store: Current,
    photo: UploadFile = File(...),
    kind: vision.Kind = Form(...),
    use_claude: bool = Form(False),
):
    if use_claude and not store.cloud_allowed:
        raise HTTPException(403, "Cloud vision is disabled in this demo.")
    return vision.count(photo, kind, use_claude)


class QR(Input):
    order: Label


@app.post("/api/qr")
def display_qr(payload: QR, store: Current):
    _, state = store.read()
    for t in state["orders"]:
        if t["id"] == payload.order and t["status"] == "in_transit" and t.get("qr_token"):
            return {"image": vision.qr_image(t)}
    raise HTTPException(422, "Only newly dispatched, in-transit orders have a live code.")


@app.post("/api/scan-qr")
def scan_qr(store: Current, photo: UploadFile = File(...)):
    version, state = store.read()
    return {"version": version, **vision.decode(photo, state)}


class Checkout(Input):
    order: Label


class Verify(Input):
    session: str


def stripe_client(store):
    if not can_pay(store):
        raise HTTPException(403, "Stripe test checkout is disabled.")
    return stripe.StripeClient(os.environ["STRIPE_SECRET_KEY"]).v1.checkout.sessions


@app.post("/api/checkout")
def checkout(payload: Checkout, store: Current):
    client = stripe_client(store)
    _, state = store.read()
    order = next((o for o in state["orders"] if o["id"] == payload.order), None)
    if not order or order["status"] != "received" or order.get("paid") or order["freight"] <= 0:
        raise HTTPException(422, "Select an unpaid, received shipment with a freight charge.")
    base = os.environ["APP_URL"].rstrip("/")
    try:
        result = client.create(
            {
                "mode": "payment",
                "success_url": base + "/?session_id={CHECKOUT_SESSION_ID}#transfers",
                "cancel_url": base + "/#transfers",
                "client_reference_id": store.owner,
                "metadata": {
                    "order": order["id"],
                    "product": "siterelay",
                    "scope": "demo" if store.demo else "account",
                },
                "line_items": [
                    {
                        "quantity": 1,
                        "price_data": {
                            "currency": "inr",
                            "unit_amount": order["freight"] * 100,
                            "product_data": {"name": "SiteRelay · test freight " + order["id"]},
                        },
                    }
                ],
            }
        )
        return {"url": result.url}
    except stripe.StripeError as exc:
        raise HTTPException(502, "Stripe could not create a test checkout.") from exc


@app.post("/api/verify")
def verify(payload: Verify, store: Current):
    client = stripe_client(store)
    if not payload.session.startswith("cs_test_") or len(payload.session) > 256:
        raise HTTPException(422, "Invalid sandbox checkout ID.")
    try:
        receipt = client.retrieve(payload.session)
    except stripe.StripeError as exc:
        raise HTTPException(502, "Could not verify the Stripe session.") from exc
    return record_payment(receipt, store)


def metadata(receipt):
    fields = receipt.metadata
    if isinstance(fields, stripe.StripeObject):
        return fields.to_dict()
    return fields or {}


def record_payment(receipt, store):
    version, state = store.read()
    order = next((o for o in state["orders"] if o["id"] == metadata(receipt).get("order")), None)
    if (
        metadata(receipt).get("product") != "siterelay"
        or metadata(receipt).get("scope") != ("demo" if store.demo else "account")
        or receipt.livemode
        or receipt.payment_status != "paid"
        or receipt.client_reference_id != store.owner
        or not order
        or order["status"] != "received"
        or receipt.currency != "inr"
        or receipt.amount_total != order["freight"] * 100
    ):
        raise HTTPException(422, "Payment does not match the shipment.")
    if not order.get("paid"):
        order["paid"] = True
        state["history"].insert(
            0,
            dict(
                id=uuid4().hex,
                note="Test freight payment confirmed",
                order=order["id"],
                at=datetime.now(timezone.utc).isoformat(),
            ),
        )
        store.save(version, state)
    return {"verified": True}


@app.post("/api/stripe/webhook")
async def webhook(request: Request):
    secret = os.getenv("STRIPE_WEBHOOK_SECRET")
    if not secret or not os.getenv("STRIPE_SECRET_KEY", "").startswith("sk_test_"):
        raise HTTPException(403, "Test webhooks are disabled.")
    try:
        event = stripe.Webhook.construct_event(
            await request.body(), request.headers.get("stripe-signature", ""), secret
        )
    except (ValueError, stripe.SignatureVerificationError) as exc:
        raise HTTPException(400, "Invalid webhook signature.") from exc
    if event.livemode or event.type not in (
        "checkout.session.completed",
        "checkout.session.async_payment_succeeded",
    ):
        return {"ignored": True}
    receipt = event.data.object
    if metadata(receipt).get("product") != "siterelay" or receipt.payment_status != "paid":
        return {"ignored": True}
    try:
        owner = UUID(receipt.client_reference_id)
    except (ValueError, TypeError, AttributeError) as exc:
        raise HTTPException(400, "Missing workspace.") from exc
    store = Store.from_signed_event(owner, metadata(receipt).get("scope") == "demo")
    if not can_pay(store):
        raise HTTPException(403, "Test checkout is disabled.")
    return await run_in_threadpool(record_payment, receipt, store)


dist = Path(__file__).resolve().parents[1] / "web" / "dist"
if dist.is_dir():
    app.mount("/", StaticFiles(directory=dist, html=True), name="site")
