"""Validated, atomic edits to a single contractor's workspace."""

from datetime import datetime, timezone
from typing import Annotated, Literal, Union
from uuid import uuid4

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from .demo import workspace
from .insights import check_bill, ref_key, return_pairs
from .planner import balances, plan, quote, route

Label = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
Count = Annotated[int, Field(ge=0, le=10_000_000, strict=True)]
Positive = Annotated[int, Field(gt=0, le=10_000_000, strict=True)]
Distance = Annotated[int, Field(ge=0, le=5000, strict=True)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Site(Input):
    action: Literal["site"]
    name: Label
    area: Label
    distances: dict[Label, Distance]


class Item(Input):
    action: Literal["item"]
    name: Label
    spec: Label
    unit: Label
    capacity: Positive
    price: Positive
    kind: Literal["steel", "cement", "brick", "tiles", "pipe", "sand", "other"] = "other"


class Stock(Input):
    action: Literal["stock"]
    site: Label
    item: Label
    on_hand: Count
    target: Count
    reserve: Count
    blocked: Count


class Usage(Input):
    action: Literal["usage"]
    site: Label
    item: Label
    task: Label
    days: list[Count] = Field(min_length=3, max_length=28)
    lead: Annotated[int, Field(ge=0, le=365, strict=True)]


class Supplier(Input):
    action: Literal["supplier"]
    site: Label
    item: Label
    supplier: Label
    price: Positive
    freight: Count
    lead: Annotated[int, Field(ge=0, le=365, strict=True)]


class Pair(Input):
    action: Literal["pair"]
    source: Label
    destination: Label
    outbound: Label
    back: Label
    rate: Count
    compatible: Literal[True]


class Reconcile(Input):
    action: Literal["reconcile"]
    entry: Label
    note: Label


class Resolve(Input):
    action: Literal["resolve"]
    order: Label
    recovered: Count
    note: Label


class Receipt(Input):
    price: Positive | None = None
    item: Label
    qty: Positive


class Delivery(Input):
    action: Literal["delivery"]
    subtotal: Positive | None = None
    reviewed: bool = False
    reference: Label
    site: Label
    lines: list[Receipt] = Field(min_length=1, max_length=40)


class Rates(Input):
    action: Literal["rates"]
    fee: Count
    rate: Count


class Pricing(Input):
    action: Literal["pricing"]
    item: Label
    price: Positive
    capacity: Positive


class Approve(Input):
    action: Literal["approve"]
    source: Label
    destination: Label
    item: Label
    qty: Positive


class Move(Input):
    action: Literal["dispatch", "cancel"]
    order: Label


class Receive(Input):
    action: Literal["receive"]
    actual: Count | None = None
    proof: Label | None = None
    order: Label


class Reset(Input):
    action: Literal["reset"]


class Change(Input):
    version: Count
    change: Annotated[
        Union[
            Site,
            Item,
            Stock,
            Delivery,
            Rates,
            Pricing,
            Approve,
            Move,
            Receive,
            Reset,
            Supplier,
            Usage,
            Pair,
            Resolve,
            Reconcile,
        ],
        Field(discriminator="action"),
    ]


def lookup(items, key):
    for item in items:
        if item["id"] == key:
            return item
    raise ValueError("This entry does not exist. Refresh your workspace.")


def stock(state, site, item):
    lookup(state["sites"], site)
    lookup(state["catalog"], item)
    for row in state["stock"]:
        if row["site"] == site and row["item"] == item:
            return row
    row = dict(site=site, item=item, on_hand=0, target=0, reserve=0, blocked=0)
    state["stock"].append(row)
    return row


def apply(state, change, demo):
    now = datetime.now(timezone.utc).isoformat()
    uid = uuid4().hex[:12]
    sites, catalog = state["sites"], state["catalog"]
    order_id = None
    if isinstance(change, Reset):
        if not demo:
            raise ValueError("Reset is only available in the demo.")
        return workspace()
    if isinstance(change, Site):
        if len(sites) >= 20 or any(s["name"].casefold() == change.name.casefold() for s in sites):
            raise ValueError("Use a distinct site name. Maximum 20 sites.")
        if set(change.distances) != {s["id"] for s in sites}:
            raise ValueError("Enter the road distance to every existing site.")
        sites.append(dict(id=uid, name=change.name, area=change.area))
        for other, km in change.distances.items():
            state["distances"][route(uid, other)] = km
        note = f"Added site · {change.name}"
    elif isinstance(change, Item):
        if len(catalog) >= 100 or any(
            (item["name"].casefold(), item["spec"].casefold())
            == (change.name.casefold(), change.spec.casefold())
            for item in catalog
        ):
            raise ValueError("Use a distinct material and specification. Maximum 100 entries.")
        catalog.append(dict(id=uid, **change.model_dump(exclude={"action"})))
        note = f"Added material · {change.name} · {change.spec}"
    elif isinstance(change, Stock):
        row = stock(state, change.site, change.item)
        difference = row["on_hand"] - change.on_hand
        row.update(change.model_dump(exclude={"action"}))
        current = next(
            x for x in balances(state) if x["site"] == change.site and x["item"] == change.item
        )
        if current["blocked"] + current["outgoing"] > change.on_hand:
            raise ValueError(
                "Damaged and committed units exceed stock. Cancel any affected approvals first."
            )
        note = f"{lookup(sites, change.site)['name']} · {lookup(catalog, change.item)['name']} stock updated"
        if difference > 0:
            state.setdefault("reductions", []).insert(
                0,
                dict(
                    id=uid,
                    site=change.site,
                    item=change.item,
                    qty=difference,
                    before=change.on_hand + difference,
                    after=change.on_hand,
                    value=lookup(catalog, change.item)["price"] * difference,
                    at=now,
                ),
            )
            note += f" · {difference} fewer units to review"
    elif isinstance(change, Reconcile):
        reductions = state.get("reductions", [])
        entry = lookup(reductions, change.entry)
        note = f"Count reviewed · {lookup(sites, entry['site'])['name']} · {lookup(catalog, entry['item'])['name']} · {entry['qty']} fewer · {change.note}"
        reductions.remove(entry)
    elif isinstance(change, Delivery):
        refs = state.setdefault("receipts", [])
        if not ref_key(change.reference):
            raise ValueError("Use a bill number with letters or digits.")
        audit = check_bill(
            state, change.reference, change.site, [l.model_dump() for l in change.lines], change.subtotal
        )
        if audit["duplicate"]:
            raise ValueError("A receipt with this reference has already been added.")
        if audit["alerts"] and not change.reviewed:
            raise ValueError("Review bill warnings before accepting this delivery.")
        bills = state.setdefault("bills", [])
        bills.insert(
            0,
            dict(
                reference=change.reference,
                site=change.site,
                counts=audit["counts"],
                alerts=audit["alerts"],
                at=now,
            ),
        )
        del bills[200:]
        for line in change.lines:
            row = stock(state, change.site, line.item)
            row["on_hand"] += line.qty
            if row["on_hand"] > 10_000_000:
                raise ValueError("Quantity exceeds the stock limit.")
        refs.append(change.reference.casefold())
        note = f"Bill {change.reference} · {lookup(sites, change.site)['name']} · {len(change.lines)} lines received"
    elif isinstance(change, Usage):
        stock(state, change.site, change.item)
        state.setdefault("usage", {})[change.site + ":" + change.item] = dict(
            task=change.task, days=change.days, lead=change.lead
        )
        note = f"Usage history updated · {change.task} · {len(change.days)} days"
    elif isinstance(change, Supplier):
        lookup(sites, change.site)
        material = lookup(catalog, change.item)
        quotes = [
            q
            for q in state.get("quotes", [])
            if (q["site"], q["item"], q["supplier"].casefold())
            != (change.site, change.item, change.supplier.casefold())
        ]
        if len(quotes) >= 500:
            raise ValueError("Maximum of 500 active quotes. Update an existing supplier.")
        state["quotes"] = [*quotes, change.model_dump(exclude={"action"})]
        note = (
            f"Quote saved · {change.supplier} · {material['name']} · ₹{change.price}/{material['unit']}"
        )
    elif isinstance(change, Pair):
        candidate = next(
            (
                p
                for p in return_pairs(plan(state))
                if (
                    p["outbound"]["source"],
                    p["outbound"]["destination"],
                    p["outbound"]["item"],
                    p["back"]["item"],
                )
                == (change.source, change.destination, change.outbound, change.back)
            ),
            None,
        )
        if not candidate or change.rate > state["rate"]:
            raise ValueError("Review the two trips and enter a discounted return rate.")
        a, b = candidate["outbound"], candidate["back"]
        difference = (state["rate"] - change.rate) * b["km"]
        if difference <= 0:
            raise ValueError("No freight reduction for this combination.")
        b.update(freight=b["freight"] - difference, savings=b["savings"] + difference)
        back_id = uuid4().hex[:12]
        a.update(id=uid, paired=back_id, leg="outbound", created=now, updated=now, status="approved")
        b.update(
            id=back_id,
            paired=uid,
            leg="return",
            created=now,
            updated=now,
            status="approved",
            discount=difference,
        )
        state["orders"][0:0] = [a, b]
        order_id = uid
        note = f"Both loads reserved · return rate ₹{change.rate}/km · estimated freight reduction ₹{difference}"
    elif isinstance(change, Pricing):
        item = lookup(catalog, change.item)
        item.update(price=change.price, capacity=change.capacity)
        note = f"Updated purchase and transport estimates · {item['name']}"
    elif isinstance(change, Rates):
        state.update(fee=change.fee, rate=change.rate)
        note = f"Freight updated · ₹{change.fee} loading + ₹{change.rate}/km"
    elif isinstance(change, Approve):
        item = lookup(catalog, change.item)
        if not any(
            t["source"] == change.source
            and t["destination"] == change.destination
            and t["item"] == change.item
            and change.qty <= t["qty"]
            for t in plan(state)["transfers"]
        ):
            raise ValueError("Quantity or route no longer available. Review the latest plan.")
        order = quote(state, item, change.source, change.destination, change.qty)
        if order["savings"] <= 0:
            raise ValueError("This quantity costs more to move than it saves.")
        order_id = uid
        order.update(id=uid, status="approved", created=now, updated=now)
        state["orders"].insert(0, order)
        note = f"Approved · {order['qty']} {item['unit']} of {item['name']}"
    elif isinstance(change, Resolve):
        order = lookup(state["orders"], change.order)
        if order["status"] != "review" or change.recovered > order["qty"] - order["received_qty"]:
            raise ValueError("Check the outstanding quantity and transfer status.")
        dest = stock(state, order["destination"], order["item"])
        if dest["on_hand"] + change.recovered > 10_000_000:
            raise ValueError("Stock limit exceeded.")
        dest["on_hand"] += change.recovered
        order["received_qty"] += change.recovered
        missing = order["qty"] - order["received_qty"]
        delivered = order["gross"] // order["qty"] * order["received_qty"]
        order.update(
            status="received",
            updated=now,
            resolution=change.note,
            lost=missing,
            savings=delivered - order["freight"],
        )
        order_id = order["id"]
        note = f"Delivery reviewed · {change.recovered} recovered · {missing} short · {change.note}"
    elif isinstance(change, (Move, Receive)):
        order = lookup(state["orders"], change.order)
        changes = {
            "dispatch": ("approved", "in_transit"),
            "receive": ("in_transit", "received"),
            "cancel": ("approved", "cancelled"),
        }
        expected, status = changes[change.action]
        if order["status"] != expected:
            raise ValueError("This transfer has already changed. Refresh and try again.")
        partner = lookup(state["orders"], order["paired"]) if order.get("paired") else None
        if change.action == "cancel" and partner:
            if partner["status"] == "approved":
                partner.update(status="cancelled", updated=now)
            elif order["leg"] != "return":
                raise ValueError("Check the paired transfer first.")
        if change.action == "dispatch":
            if partner and order["leg"] == "return" and partner["status"] != "received":
                raise ValueError("Receive the outbound load before sending this truck back.")
            order["qr_token"] = uuid4().hex
            row = stock(state, order["source"], order["item"])
            if row["on_hand"] - row["blocked"] - row["reserve"] - row["target"] < order["qty"]:
                raise ValueError(
                    "Source requirements changed. Cancel the approval and review the new plan."
                )
            row["on_hand"] -= order["qty"]
        if change.action == "receive":
            if change.proof and change.proof != order.get("qr_token"):
                raise ValueError("QR code does not match this shipment.")
            actual = order["qty"] if change.actual is None else change.actual
            if actual > order["qty"]:
                raise ValueError("Count exceeds the dispatched quantity. Recheck the shipment.")
            dest = stock(state, order["destination"], order["item"])
            if dest["on_hand"] + actual > 10_000_000:
                raise ValueError("Stock limit exceeded.")
            dest["on_hand"] += actual
            order.update(received_qty=actual, verified_by="QR" if change.proof else "Manual")
            order.pop("qr_token", None)
            if actual < order["qty"]:
                status = "review"
                order["short_at_receipt"] = order["qty"] - actual
        order.update(status=status, updated=now)
        order_id = order["id"]
        note = f"{status.replace('_', ' ').title()} · {lookup(catalog, order['item'])['name']} to {lookup(sites, order['destination'])['name']}"
        if status == "review":
            note = f"Delivery alert · {order['short_at_receipt']} {lookup(catalog, order['item'])['unit']} short · freight on hold"
        if status == "received":
            note += f" · {order['verified_by']}"
    else:
        raise ValueError("Unsupported change.")
    state["history"].insert(0, dict(id=uid, note=note, at=now, order=order_id))
    state["history"] = state["history"][:100]
    return state
