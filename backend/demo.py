"""Fictional Indore projects, estimates in whole rupees. No live data."""


def workspace(demo=True):
    state = dict(sites=[], distances={}, catalog=[], stock=[], orders=[], history=[], fee=450, rate=48)
    if not demo:
        return state
    state["sites"] = [
        dict(id="oak", name="Oakwood Heights", area="Vijay Nagar"),
        dict(id="sky", name="Skyline Plaza", area="Super Corridor"),
        dict(id="park", name="Parkview Villas", area="Rau"),
        dict(id="city", name="Metro Square", area="Palasia"),
    ]
    state["distances"] = {
        "oak:sky": 14,
        "oak:park": 22,
        "city:oak": 6,
        "park:sky": 18,
        "city:sky": 13,
        "city:park": 15,
    }
    # One catalogue entry per exact specification. Counts in whole handling units.
    for sku, name, spec, unit, price, capacity, kind in [
        ("cem", "OPC cement", "53 grade · 50 kg", "bags", 395, 100, "cement"),
        ("bar", "TMT steel", "Fe 500D · 12 mm × 12 m", "rods", 720, 400, "steel"),
        ("tile", "Vitrified tiles", "600 × 600 mm · A14", "boxes", 850, 140, "tiles"),
        ("brick", "Red bricks", "Class A · 9 inch", "pcs", 9, 2500, "brick"),
        ("pipe", "PVC pipe", "110 mm · 3 m", "pcs", 480, 120, "pipe"),
        ("sand", "M-sand", "Concrete grade", "tonnes", 1450, 8, "sand"),
        ("ppc", "PPC cement", "43 grade · 50 kg", "bags", 355, 100, "cement"),
        ("gray", "Vitrified tiles", "600 × 600 mm · B07", "boxes", 810, 140, "tiles"),
    ]:
        state["catalog"].append(
            dict(id=sku, name=name, spec=spec, unit=unit, price=price, capacity=capacity, kind=kind)
        )
    for site, item, on_hand, target, reserve, blocked in [
        ("oak", "cem", 320, 180, 20, 0),
        ("sky", "cem", 35, 125, 10, 0),
        ("park", "bar", 238, 140, 10, 8),
        ("city", "bar", 45, 120, 5, 0),
        ("sky", "tile", 115, 60, 5, 0),
        ("park", "tile", 22, 60, 2, 0),
        ("city", "brick", 5200, 3000, 200, 0),
        ("oak", "brick", 1400, 3100, 100, 0),
        ("park", "pipe", 90, 50, 10, 0),
        ("sky", "pipe", 12, 36, 0, 0),
        ("city", "sand", 8, 15, 1, 0),
        ("oak", "sand", 20, 20, 0, 0),
        ("sky", "ppc", 80, 75, 5, 0),
        ("city", "gray", 50, 30, 0, 0),
        ("city", "cem", 80, 80, 0, 0),
        ("oak", "tile", 18, 18, 0, 0),
    ]:
        state["stock"].append(
            dict(site=site, item=item, on_hand=on_hand, target=target, reserve=reserve, blocked=blocked)
        )
    state["usage"] = {
        "city:sand": dict(days=[2, 3, 2, 3, 3, 3, 4], lead=5, task="Foundation pour"),
        "sky:cem": dict(days=[8, 9, 9, 10, 9, 10, 10], lead=4, task="Plastering"),
        "park:bar": dict(days=[12, 16, 14, 15, 15, 18, 17], lead=3, task="Column reinforcement"),
        "oak:cem": dict(days=[19, 20, 16, 17, 20, 19, 18], lead=4, task="Masonry"),
    }
    state["quotes"] = [
        dict(site="city", item="sand", supplier=name, price=price, freight=fee, lead=lead)
        for name, price, fee, lead in [
            ("Malwa Materials", 1320, 600, 5),
            ("Narmada Supply", 1360, 350, 2),
            ("Vijay Traders", 1290, 1150, 3),
        ]
    ]
    return state
