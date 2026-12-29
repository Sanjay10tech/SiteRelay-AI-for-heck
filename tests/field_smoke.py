"""Browser verification of field workflows. No microphone or cloud credentials required."""

import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

URL = os.getenv("APP_TEST_URL", "http://127.0.0.1:8000")


def check(browser, width):
    p = browser.new_page(viewport={"width": width, "height": 900}, reduced_motion="reduce")
    p.set_default_timeout(8500)
    issues = []
    p.on("pageerror", lambda exc: issues.append(str(exc)))
    # Replay a Hindi recognition event through the real callback, then use the server parser.
    p.add_init_script("""window.SpeechRecognition=class{
      start(){if(this.lang!=='hi-IN')throw Error('Expected Hindi')
        this.onresult({results:[[{transcript:'खराब अठारह'}]]})
        this.onend()
      }
      abort(){}
    }""")

    def go(section):
        p.goto(URL + "/#" + section)
        expect(p.locator("h1")).to_be_visible()

    def btn(name):
        return p.get_by_role("button", name=name, exact=True)

    def tool(name):
        p.locator(".desk-shortcuts button").filter(has_text=name).click()

    def layout(name):
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"), name
        if os.environ.get("CAPTURE_DIR"):
            p.screenshot(path=str(Path(os.environ["CAPTURE_DIR"]) / f"{name}-{width}.png"))

    dialog = p.get_by_role("dialog")
    go("field")
    p.get_by_role("button", name="Explore demo", exact=True).click()
    btn("कितनी बचत होगी?").click()
    expect(p.locator(".desk-answer")).to_contain_text("₹1,53,162")
    tool("Voice update")
    dialog.get_by_role("button", name="Speak").click()
    expect(dialog.locator("textarea")).to_have_value("खराब अठारह")
    btn("Preview impact").click()
    expect(dialog).to_contain_text("₹7,200")
    btn("Close").click()
    tool("Photo count")
    btn("Try sample pipes").click()
    expect(p.locator(".count-image button")).to_have_count(12)
    layout("camera")
    btn("Remove marker 2").click()
    expect(p.locator(".count-image button")).to_have_count(11)
    p.locator(".count-image img").click(position={"x": 5, "y": 5})
    expect(p.locator(".count-image button")).to_have_count(12)
    btn("Choose another photo").click()
    p.get_by_label("What are you counting?").select_option("cem")
    btn("Try sample bags").click()
    expect(p.locator(".count-image button")).to_have_count(12)
    btn("Close").click()
    tool("Check a bill")
    dialog.locator("textarea").fill("Bill F-1002\nOPC cement 53 grade 25 bags @ 600\nSubtotal 9900")
    btn("Read bill").click()
    expect(dialog.locator(".audit-block")).to_contain_text("Subtotal does not match")
    expect(dialog.locator(".audit-block")).to_contain_text("25%")
    layout("audit")
    btn("Close").click()
    btn("Demand & delays").click()
    expect(p.locator(".usage-row")).to_have_count(4)
    btn("Edit Foundation pour").click()
    dialog.locator("[name=days]").fill("1,1,3")
    btn("Save forecast").click()
    expect(p.locator(".usage-row").filter(has_text="Foundation pour")).to_contain_text("3.5 days")
    btn("Suppliers").click()
    expect(p.locator(".vendor").first).to_contain_text("Malwa Materials")
    btn("Add quote").click()
    for name, val in [
        ("name", "Central Supplies"),
        ("price", "1150"),
        ("freight", "100"),
        ("lead", "1"),
    ]:
        dialog.locator("[name=" + name + "]").fill(val)
    btn("Save quote").click()
    expect(p.locator(".vendor").first).to_contain_text("₹9,300")
    btn("Return trucks").click()
    expect(p.locator(".return-pricing")).to_contain_text("₹432")
    p.locator("main").get_by_role("checkbox").check()
    btn("Reserve both loads").click()
    expect(p.locator(".shipment")).to_have_count(2)
    expect(btn("Dispatch").last).to_be_disabled()
    btn("Cancel").first.click()
    btn("Cancel transfer").click()
    expect(p.locator(".shipment .badge")).to_have_text(["Cancelled", "Cancelled"])
    go("overview")
    btn("Review").first.click()
    btn("Approve transfer").click()
    btn("Dispatch").click()
    btn("Confirm dispatch").click()
    btn("Delivery QR").click()
    with p.expect_download() as download:
        p.get_by_role("link", name="Save QR").click()
    layout("delivery")
    btn("Close").click()
    btn("Scan delivery QR").click()
    dialog.locator("input[type=file]").set_input_files(
        {"name": "code.png", "mimeType": "image/png", "buffer": download.value.path().read_bytes()}
    )
    expect(dialog).to_contain_text("QR matched")
    p.get_by_label("Actual quantity received").fill("70")
    expect(dialog).to_contain_text("₹7,200")
    btn("Report shortage").click()
    expect(p.locator(".shipment").first).to_contain_text("Freight on hold")
    expect(p.locator(".shipment").first).to_contain_text("QR · 70 of 80 received")
    layout("held")
    go("field")
    expect(p.locator(".desk-lower")).to_contain_text("10 rods missing")
    p.locator(".desk-row").filter(has_text="10 rods missing").click()
    p.get_by_label("Recovered quantity").fill("6")
    p.get_by_label("Investigation note").fill("Recounted with supervisor")
    btn("Close review").click()
    expect(p.locator(".shipment").first).to_contain_text("76 of 80 received")
    assert not issues, issues
    print("Passed field tools, QR and inventory at", width, flush=True)
    p.close()


if __name__ == "__main__":
    with sync_playwright() as runner:
        browser = runner.chromium.launch(executable_path=os.getenv("CHROME_PATH"))
        for size in [1440, 390]:
            check(browser, size)
        browser.close()
