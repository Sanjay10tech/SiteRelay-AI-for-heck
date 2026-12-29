"""Plan whole units with fixed costs for each truckload."""

from math import ceil

from ortools.sat.python import cp_model


def route(a, b):
    return ":".join(sorted((a, b)))


def balances(state):
    rows = {(r["site"], r["item"]): dict(r, outgoing=0, incoming=0) for r in state["stock"]}
    for order in state["orders"]:
        if order["status"] == "approved":
            rows[order["source"], order["item"]]["outgoing"] += order["qty"]
        if order["status"] in ("approved", "in_transit"):
            rows[order["destination"], order["item"]]["incoming"] += order["qty"]
    for row in rows.values():
        free = row["on_hand"] - row["blocked"] - row["target"] - row["reserve"] - row["outgoing"]
        # Inbound stock covers a need but cannot be offered elsewhere until received.
        row["surplus"] = max(0, free)
        row["need"] = max(0, -free - row["incoming"])
    return list(rows.values())


def quote(state, item, source, destination, qty):
    km = state["distances"][route(source, destination)]
    trucks = ceil(qty / item["capacity"])
    freight = trucks * (state["fee"] + state["rate"] * km)
    gross = qty * item["price"]
    return dict(
        source=source,
        destination=destination,
        item=item["id"],
        qty=qty,
        km=km,
        trucks=trucks,
        freight=freight,
        gross=gross,
        savings=gross - freight,
    )


def plan(state):
    rows = balances(state)
    catalog = {i["id"]: i for i in state["catalog"]}
    model = cp_model.CpModel()
    sources = [r for r in rows if r["surplus"]]
    sinks = [r for r in rows if r["need"]]
    arcs, benefits = [], []
    for src in sources:
        item = catalog[src["item"]]
        for dst in sinks:
            if src["item"] != dst["item"]:
                continue
            limit = min(src["surplus"], dst["need"])
            trip = quote(state, item, src["site"], dst["site"], 1)["freight"]
            if min(limit, item["capacity"]) * item["price"] <= trip:
                continue
            qty = model.new_int_var(0, limit, f"qty_{len(arcs)}")
            loads = model.new_int_var(0, ceil(limit / item["capacity"]), f"trips_{len(arcs)}")
            model.add(qty <= item["capacity"] * loads)
            model.add(qty >= (loads - 1) * item["capacity"] + 1)
            benefit = qty * item["price"] - loads * trip
            model.add(benefit >= loads)
            benefits.append(benefit)
            arcs.append((src, dst, qty))
    transfers = []
    if arcs:
        for row in sources:
            model.add(sum(q for s, _, q in arcs if s is row) <= row["surplus"])
        for row in sinks:
            model.add(sum(q for _, d, q in arcs if d is row) <= row["need"])
        model.maximize(sum(benefits))
        solver = cp_model.CpSolver()
        solver.parameters.num_search_workers = 1
        solver.parameters.max_time_in_seconds = 2
        status = solver.solve(model)
        if status not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
            raise TimeoutError("Planning timed out. Try a smaller set of sites.")
        for src, dst, amount in arcs:
            if qty := solver.value(amount):
                transfers.append(quote(state, catalog[src["item"]], src["site"], dst["site"], qty))
    purchases, baseline = [], 0
    for dst in sinks:
        price = catalog[dst["item"]]["price"]
        baseline += dst["need"] * price
        remaining = dst["need"] - sum(
            t["qty"] for t in transfers if (t["destination"], t["item"]) == (dst["site"], dst["item"])
        )
        if remaining:
            purchases.append(
                dict(site=dst["site"], item=dst["item"], qty=remaining, cost=remaining * price)
            )
    total = {key: sum(t[key] for t in transfers) for key in ("freight", "gross", "savings")}
    return dict(
        transfers=sorted(transfers, key=lambda t: -t["savings"]),
        purchases=purchases,
        baseline=baseline,
        remaining=baseline - total["gross"],
        **total,
    )
