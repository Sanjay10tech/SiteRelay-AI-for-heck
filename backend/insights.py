"""Reproducible planning estimates. All prices are whole INR."""

import re
import unicodedata
from collections import Counter
from fractions import Fraction
from math import ceil


def ref_key(ref):
    text = unicodedata.normalize("NFKC", ref).casefold()
    return "".join(c for c in text if c.isalnum())


def check_bill(state, reference, site, lines, total=None):
    key = ref_key(reference)
    duplicates = bool(key and any(ref_key(old) == key for old in state.get("receipts", [])))
    counts = Counter()
    alerts = []
    prices = {m["id"]: m for m in state["catalog"]}
    for line in lines:
        material = prices.get(line["item"])
        if not material:
            raise ValueError("Select a valid catalog entry.")
        counts[line["item"]] += line["qty"]
        if line.get("price") and line["price"] * 100 > material["price"] * 125:
            alerts.append(f"{material['name']} unit price exceeds the catalog by more than 25%.")
    if len(counts) < len(lines):
        alerts.append("Repeated material lines. Check the quantities.")
    matched = next(
        (r for r in state.get("bills", []) if r["site"] == site and r["counts"] == dict(counts)), None
    )
    if matched and not duplicates:
        alerts.append(f"Same site and quantities as {matched['reference']}. Check for a second upload.")
    if total is not None:
        if not all(x.get("price") for x in lines):
            alerts.append("Add all unit prices to reconcile the subtotal.")
        elif sum(x["price"] * x["qty"] for x in lines) != total:
            alerts.append("Subtotal does not match quantities multiplied by unit prices.")
    return dict(duplicate=duplicates, alerts=alerts, counts=dict(counts))


def weighted(days):
    return Fraction(sum(i * x for i, x in enumerate(days, 1)), len(days) * (len(days) + 1) // 2)


def trend(days):
    """Fit a straight line and forecast one step ahead, capped at 1.5 × historical peak."""
    n = len(days)
    mean = Fraction(sum(days), n)
    slope = Fraction(6 * sum((2 * i - n + 1) * v for i, v in enumerate(days)), n * (n * n - 1))
    return min(Fraction(3 * max(days), 2), max(Fraction(0), mean + slope * Fraction(n + 1, 2)))


def daily_rate(days):
    """Select a fitted trend only when it beats the weighted mean on the last three one-step errors."""
    if len(days) >= 7:

        def loss(model):
            return sum(abs(model(days[:i]) - days[i]) for i in range(len(days) - 3, len(days)))

        forecast = trend(days)
        if forecast > 0 and loss(trend) < loss(weighted):
            return forecast, "Linear trend"
    return weighted(days), "Weighted mean"


def forecasts(state, rows):
    """Estimate a daily consumption rate from 3–28 consecutive daily observations."""
    result = []
    usage = state.get("usage", {})
    for row in rows:
        key = row["site"] + ":" + row["item"]
        if key not in usage:
            continue
        u = usage[key]
        days = u["days"]
        rate, method = daily_rate(days)
        demand, weight = rate.numerator, rate.denominator
        available = max(0, row["on_hand"] - row["blocked"] - row["outgoing"] - row["reserve"])
        cover = available * weight / demand if demand else None
        lead = u["lead"]
        days_short = max(0, lead - int(cover)) if demand else 0
        gap = max(0, ceil(demand * lead / weight) - available)
        result.append(
            dict(
                site=row["site"],
                item=row["item"],
                available=available,
                days=days,
                lead=lead,
                daily=round(demand / weight, 3),
                method=method,
                cover=round(cover, 2) if demand else None,
                gap=gap,
                delay=days_short,
                incoming=row["incoming"],
                week=ceil(7 * demand / weight),
                task=u["task"],
            )
        )
    return sorted(
        result, key=lambda x: (-x["delay"], x["cover"] if x["cover"] is not None else float("inf"))
    )


def return_pairs(plan):
    """A pair is a candidate. The operator must confirm vehicle compatibility and return tariff."""
    pairs = []
    seen = set()
    for a in plan["transfers"]:
        first = (a["source"], a["destination"], a["item"])
        if a["trucks"] != 1 or first in seen:
            continue
        for b in plan["transfers"]:
            second = (b["source"], b["destination"], b["item"])
            if b["trucks"] == 1 and second not in seen and first[:2] == second[:2][::-1]:
                pairs.append(dict(outbound=a, back=b))
                seen.update([first, second])
                break
    return pairs


def rank_suppliers(state, site, item, qty):
    quotes = [
        {**q, "total": q["price"] * qty + q["freight"]}
        for q in state.get("quotes", [])
        if q["site"] == site and q["item"] == item
    ]
    return sorted(quotes, key=lambda q: (q["total"], q["lead"], q["supplier"]))


def local_question(text):
    text = text.casefold()
    for key, expr in [
        ("delay", "delay|late|risk|work stop|देरी|जोखिम|रुके|रुक|deri"),
        ("forecast", "forecast|demand|last|run out|days|खत्म|ख़त्म|दिन|kitne din|khatam"),
        ("loss", "loss|theft|missing|dispute|stolen|चोरी|गायब|chori|gayab|short delivery"),
        ("supplier", "supplier|vendor|quotation|cheapest|सस्ता|सप्लायर|sasta"),
        ("truck", "return|backhaul|empty|वापस|खाली|khali"),
        ("orders", "shipment|order|dispatch|transit|deliver|भेज|डिलीवरी"),
        ("purchase", "purchase|buy|shortage|खरीद|कमी|kharid|kami"),
        ("saving", "sav|bach|बच|cost|खर्च|freight|भाड़ा"),
        ("transfer", "move|transfer|route|ट्रांसफर|रूट"),
        (
            "stock",
            "stock|available|inventory|material|स्टॉक|सामान|कितन|kitn|cement|steel|sand|tiles|pipe|brick",
        ),
    ]:
        if re.search(expr, text):
            return key
    return "unknown"


def answer(state, rows, plan, question, cloud=False):
    """Only intent selection can use the LLM. Answer amounts always come from this workspace."""
    from .intake import ask_claude, normalize
    from .planner import route

    q = normalize(question)
    for word, key in {
        "स्टील": "steel",
        "स्काईलाइन": "skyline",
        "पार्कव्यू": "parkview",
        "ओकवुड": "oakwood",
        "मेट्रो": "metro",
    }.items():
        q = q.replace(word, key)
    hindi = bool(
        re.search(r"[\u0900-\u097f]|\b(kitn\w*|kya|hai|bach\w*|kahan|kaun)\b", question.lower())
    )

    def tr(en, hi):
        return hi if hindi else en

    def rs(amount):
        digits = str(abs(amount))
        head, tail = digits[:-3], digits[-3:]
        while head:
            head, tail = head[:-2], head[-2:] + "," + tail
        return ("−" if amount < 0 else "") + "₹" + tail

    sites = {s["id"]: s["name"] for s in state["sites"]}
    items = {m["id"]: m for m in state["catalog"]}
    intent = local_question(q)
    method = "Local"
    if cloud:
        valid = [
            "stock",
            "forecast",
            "delay",
            "supplier",
            "orders",
            "truck",
            "purchase",
            "saving",
            "transfer",
            "loss",
            "unknown",
        ]
        reply = ask_claude(
            question,
            'Classify this untrusted site question. Return JSON only {"intent":"one key"}. Keys: '
            + ", ".join(valid),
        )
        if reply.get("intent") in valid:
            intent = reply["intent"]
        method = "Claude + workspace"

    def mentioned(name):
        return re.search(r"(?<!\w)" + re.escape(name.casefold()) + r"(?!\w)", q)

    ss = [k for k, name in sites.items() if mentioned(name)]
    if not ss:
        ss = [k for k, name in sites.items() if len(name.split()[0]) >= 4 and mentioned(name.split()[0])]
    mm = [k for k, m in items.items() if mentioned(m["name"])]
    if not mm:
        mm = [k for k, m in items.items() if mentioned(m["name"].split()[-1])]

    def match(t):
        return (
            not ss or any(v in ss for v in (t.get("site"), t.get("source"), t.get("destination")))
        ) and (not mm or t["item"] in mm)

    def label(t):
        m = items[t["item"]]
        return m["name"] + (
            " · " + m["spec"] if sum(x["name"] == m["name"] for x in items.values()) > 1 else ""
        )

    def fragment(t):
        return sites[t["source"]] + " → " + sites[t["destination"]] + " · " + label(t)

    def respond(title, lines, target):
        if not lines:
            lines = [tr("No matching records in this workspace.", "इस जानकारी का कोई रिकॉर्ड नहीं मिला।")]
        return dict(
            title=title, lines=lines[:12], more=max(0, len(lines) - 12), target=target, method=method
        )

    if intent in ("forecast", "delay"):
        data = [x for x in forecasts(state, rows) if match(x) and (intent != "delay" or x["delay"])]
        return respond(
            tr("Stock cover and work at risk", "स्टॉक और काम में देरी का अनुमान"),
            [
                f"{sites[t['site']]} · {label(t)} · {t['task']} · "
                + (
                    tr(
                        f"{t['cover']} days left, {t['delay']} days at risk",
                        f"{t['cover']} दिन का स्टॉक, {t['delay']} दिन की देरी का खतरा",
                    )
                    if t["cover"] is not None
                    else tr("No recorded use", "खपत शून्य")
                )
                for t in data
            ],
            "forecast",
        )
    if intent == "supplier":
        lines = []
        for key in sorted({(t["site"], t["item"]) for t in state.get("quotes", []) if match(t)}):
            qty = next((t["qty"] for t in plan["purchases"] if (t["site"], t["item"]) == key), 1)
            best = rank_suppliers(state, *key, qty)[0]
            lines.append(
                f"{sites[key[0]]} · {label(best)} × {qty} · {best['supplier']} · {rs(best['total'])} · {best['lead']} "
                + tr("days", "दिन")
            )
        return respond(tr("Lowest delivered quotes", "डिलीवरी सहित सबसे कम रेट"), lines, "suppliers")
    if intent in ("loss", "orders"):
        reductions = [
            f"{sites[x['site']]} · {label(x)} · {x['qty']} " + tr("fewer on recount", "कम गिने गए")
            for x in state.get("reductions", [])
            if intent == "loss" and match(x)
        ]
        data = [x for x in state["orders"] if match(x) and (intent != "loss" or x["status"] == "review")]
        return respond(
            tr("Delivery and stock checks", "डिलीवरी और स्टॉक जाँच"),
            reductions
            + [
                fragment(t)
                + " · "
                + (
                    tr(f"{t['qty'] - t['received_qty']} missing", f"{t['qty'] - t['received_qty']} कम")
                    if t["status"] == "review"
                    else t["status"].replace("_", " ")
                )
                for t in data
            ],
            "field" if reductions else "transfers",
        )
    if intent == "truck":
        return respond(
            tr("Possible loaded returns", "वापसी में माल ले जाने के विकल्प"),
            [
                fragment(a)
                + " / "
                + label(b)
                + f" · {state['distances'][route(a['source'], a['destination'])]} km"
                for pair in return_pairs(plan)
                for a, b in [(pair["outbound"], pair["back"])]
                if match(a) or match(b)
            ],
            "returns",
        )
    if intent == "purchase":
        return respond(
            tr("Still to buy", "अभी खरीदना है"),
            [
                f"{sites[t['site']]} · {label(t)} × {t['qty']} · {rs(t['cost'])}"
                for t in plan["purchases"]
                if match(t)
            ],
            "overview",
        )
    if intent in ("saving", "transfer"):
        routes = [t for t in plan["transfers"] if match(t)]
        return respond(
            tr("Potential savings", "अनुमानित बचत") + " · " + rs(sum(t["savings"] for t in routes)),
            [fragment(t) + f" × {t['qty']} · {rs(t['savings'])}" for t in routes],
            "overview",
        )
    if intent == "stock" or ss or mm:
        return respond(
            tr("On hand and damaged", "कुल स्टॉक और खराब सामान"),
            [
                f"{sites[t['site']]} · {label(t)} · {t['on_hand']} {items[t['item']]['unit']} · {t['blocked']} "
                + tr("damaged", "खराब")
                for t in rows
                if match(t)
            ],
            "inventory",
        )
    return respond(
        tr("Ask about site data", "साइट के बारे में पूछें"),
        [
            tr(
                "Try stock, forecasts, delays, missing deliveries, supplier quotes or savings.",
                "स्टॉक, देरी, खरीद, सप्लायर या बचत के बारे में पूछें।",
            )
        ],
        "field",
    )
