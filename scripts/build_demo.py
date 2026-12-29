"""Package a self-contained read-only example. Run after npm --prefix web run build."""

import base64
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web"
sys.path.insert(0, str(ROOT))

import io

from PIL import Image

from backend import insights, intake, vision
from backend.demo import workspace
from backend.planner import balances, plan


def data(path, mime):
    return "data:" + mime + ";base64," + base64.b64encode(path.read_bytes()).decode()


def snapshot():
    state = workspace()
    state["rows"] = balances(state)
    state["plan"] = plan(state)
    rates = [0, 24, 48, 72, 100, 200, 400, 800, 1200, 2000, 4000, 8000]
    damages = [0, 8, 18, 28, 38, 48, 58, 68, 78, 88]

    def calculate(rate, damage):
        s = workspace()
        s["rate"] = rate
        steel = next(row for row in s["stock"] if row["site"] == "park" and row["item"] == "bar")
        steel["blocked"] = damage
        return plan(s)

    results = [[calculate(rate, damage) for rate in rates] for damage in damages]
    assert results[1][2]["savings"] == state["plan"]["savings"] == 153162
    assert results[2][2]["savings"] == 145962
    state.update(
        demo=True,
        forecasts=insights.forecasts(state, state["rows"]),
        pairs=insights.return_pairs(state["plan"]),
    )
    answers = {
        q: insights.answer(state, state["rows"], state["plan"], q)
        for q in [
            "Which jobs risk delays?",
            "कितनी बचत होगी?",
            "What should I buy?",
            "Cheapest supplier?",
        ]
    }
    targets = {}
    for kind in ["pipe", "cement"]:
        image = vision.sample(kind)
        targets[kind] = dict(
            image="data:image/png;base64," + vision.b64(image),
            points=vision.detect(Image.open(io.BytesIO(image)), kind),
        )
    # A non-redeemable example. Live QR codes only exist in a dispatched workspace.
    qr = vision.qr_image(dict(id="EXAMPLE", qr_token="OFFLINE"))
    bill = insights.check_bill(state, "SR-DEMO", "oak", [dict(item="cem", qty=25, price=600)], 9900)
    message = "पार्कव्यू विला टीएमटी स्टील खराब अठारह"
    _, draft = intake.site_message(message, state, False)
    return dict(
        state=state,
        rates=rates,
        damages=damages,
        results=results,
        answers=answers,
        targets=targets,
        qr=qr,
        bill=bill,
        message=message,
        draft=draft,
    )


def render():
    # Vite uses esbuild. Write the standalone JS to memory to keep dist clean.
    js = subprocess.check_output(
        [
            "node",
            "-e",
            """const esbuild = require('esbuild')
        const result = esbuild.buildSync({entryPoints:['src/Demo.jsx'], bundle:true,
            jsx:'automatic', platform:'browser', minify:true, write:false,
            define:{'process.env.NODE_ENV':JSON.stringify('production')}})
        process.stdout.write(result.outputFiles[0].text)""",
        ],
        cwd=WEB,
    ).decode()
    logo = data(WEB / "public/mark.svg", "image/svg+xml")
    js = js.replace("__LOGO__", logo).replace("</script", r"<\/script")
    css = next((WEB / "dist/assets").glob("index-*.css")).read_text(encoding="utf-8")
    css = re.sub(
        r"url\((/assets/[^)]+)\)",
        lambda m: "url(" + data(WEB / "dist" / m[1][1:], "font/woff2") + ")",
        css,
    )
    css += (WEB / "src/demo.css").read_text(encoding="utf-8")
    scenarios = json.dumps(snapshot(), separators=(",", ":")).replace("<", r"\u003c")
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>SiteRelay AI · Offline transfer planner</title>
<link rel="icon" href="{logo}">
<style>{css}</style>
</head>
<body><div id="root"></div>
<noscript>Open this local file in a browser with JavaScript enabled to explore the example plans.</noscript>
<script>window.scenarios={scenarios};</script>
<script>{js}</script></body></html>"""


if __name__ == "__main__":
    output = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "SiteRelay-Login-Demo.html"
    output.write_text(render(), encoding="utf-8")
    print(output.resolve(), output.stat().st_size)
