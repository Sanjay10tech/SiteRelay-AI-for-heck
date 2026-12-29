from copy import deepcopy

import pytest

from backend.changes import Change, apply
from backend.demo import workspace
from backend.planner import balances, plan


def edit(s, action, **kwargs):
    cmd = Change(version=0, change={"action": action, **kwargs})
    return apply(deepcopy(s), cmd.change, True)


def test_demo_accounting():
    p = plan(workspace())
    assert p["baseline"] == p["remaining"] + p["freight"] + p["savings"]
    assert p["savings"] == 153162 and p["freight"] == 5658
    assert p["purchases"] == [dict(site="city", item="sand", qty=8, cost=11600)]


def test_exact_sku_and_high_cost():
    w = workspace()
    w["stock"][4]["item"] = "gray"
    assert not any(t["item"] == "tile" for t in plan(w)["transfers"])
    w["fee"] = 1_000_000
    p = plan(w)
    assert p["savings"] == 0 and p["remaining"] == p["baseline"]


def test_optimizer_avoids_an_uneconomic_second_truck():
    w = workspace()
    w["stock"][0]["on_hand"] = 302
    w["stock"][1]["target"] += 2
    result = plan(w)
    assert next(t for t in result["transfers"] if t["item"] == "cem")["qty"] == 100
    assert next(t for t in result["purchases"] if t["item"] == "cem")["qty"] == 2


def test_global_allocation_beats_nearest_first():
    w = workspace()
    w["stock"] = [
        dict(site=s, item="bar", on_hand=h, target=10, blocked=0, reserve=0)
        for s, h in [("oak", 20), ("sky", 20), ("park", 0), ("city", 0)]
    ]
    w["distances"].update({"oak:park": 1, "city:oak": 2, "park:sky": 2, "city:sky": 5})
    assert sum(t["km"] for t in plan(w)["transfers"]) == 4


def test_reservation_dispatch_and_receipt():
    w = workspace()
    move = dict(item="bar", source="park", destination="city", qty=80)
    new = edit(w, "approve", **move)
    assert balances(new)[2]["surplus"] == 0
    assert balances(new)[3]["need"] == 0
    with pytest.raises(ValueError):
        edit(new, "approve", **move)
    order = new["orders"][0]["id"]
    cancelled = edit(new, "cancel", order=order)
    assert plan(cancelled) == plan(w)
    transit = edit(new, "dispatch", order=order)
    assert balances(transit)[2]["on_hand"] == 158
    assert balances(transit)[3]["on_hand"] == 45
    assert balances(transit)[3]["need"] == 0
    received = edit(transit, "receive", order=order)
    assert balances(received)[3]["on_hand"] == 125
    with pytest.raises(ValueError):
        edit(received, "receive", order=order)


def test_three_way_tile_cycle_and_one_broken_box():
    w = workspace()
    w.update(fee=0, rate=0, stock=[])
    w["catalog"] = [dict(w["catalog"][2], id=i, spec=i, price=800) for i in ["A14", "B07", "C21"]]
    for site, surplus, shortage in [
        ("oak", "B07", "A14"),
        ("sky", "C21", "B07"),
        ("park", "A14", "C21"),
    ]:
        for sku, n in [(surplus, 4), (shortage, 0)]:
            w["stock"].append(dict(site=site, item=sku, on_hand=n, target=2, reserve=0, blocked=0))
    assert plan(w)["savings"] == 4800
    w["stock"][0]["blocked"] = 1
    assert plan(w)["remaining"] == 800
    assert plan(w)["savings"] == 4000
