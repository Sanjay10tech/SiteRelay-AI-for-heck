"""Test an exported file with Chromium offline and all networking disabled."""

import os
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def exercise(browser, archive, width):
    page = browser.new_page(
        viewport={"width": width, "height": 900}, offline=True, reduced_motion="reduce"
    )
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("request", lambda r: errors.append(r.url) if r.url.startswith(("http:", "https:")) else None)
    page.on("console", lambda m: errors.append(m.text[:300]) if m.type == "error" else None)
    page.set_default_timeout(5000)
    page.goto(archive.as_uri())
    page.get_by_role("button", name="Explore demo", exact=True).click()

    def button(name):
        return page.get_by_role("button", name=name, exact=True)

    def feature(label):
        page.locator(".desk-shortcuts button").filter(has_text=label).click()

    expect(page.locator("h1")).to_have_text("Field tools")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    if os.environ.get("CAPTURE_DIR"):
        page.evaluate("document.fonts.ready")
        page.wait_for_timeout(220)
        page.screenshot(path=str(Path(os.environ["CAPTURE_DIR"]) / f"portable{width}.png"))
    button("कितनी बचत होगी?").click()
    expect(page.locator(".desk-answer")).to_contain_text("₹1,53,162")
    for label, detail in [
        ("Photo count", "12 visible items"),
        ("Voice update", "₹1,45,962"),
        ("Check a bill", "Subtotal does not match"),
        ("QR delivery", "₹7,200"),
    ]:
        feature(label)
        expect(page.get_by_role("dialog")).to_contain_text(detail)
        button("Back to field tools").click()
    button("Return trucks").click()
    expect(page.locator(".return-pricing")).to_contain_text("₹432")
    button("Demand & delays").click()
    expect(page.locator(".usage-row")).to_have_count(4)
    button("Suppliers").click()
    expect(page.locator(".vendor")).to_have_count(3)
    button("Material plan").click()
    amount = page.locator(".amount")
    expect(amount).to_have_text("₹1,53,162")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    if os.environ.get("CAPTURE_DIR"):
        page.evaluate("document.fonts.ready")
        page.wait_for_timeout(350)
        page.screenshot(path=str(Path(os.environ["CAPTURE_DIR"]) / f"offline{width}.png"))
    button("Quick tour").click()
    button("Got it").click()
    button("Potential savings").click()
    expect(page.get_by_role("dialog")).to_contain_text("₹5,658")
    button("Back to plan").click()
    button("Filter routes by Parkview Villas").click()
    expect(button("Review")).to_have_count(3)
    button("Clear site selection").click()
    button("Expand site network").click()
    expect(page.get_by_role("dialog").locator(".detail-line")).to_have_count(5)
    button("Close").click()
    for truck in page.locator(".road-vehicle").all():
        truck.click()
        expect(button("Approve transfer")).to_have_count(0)
        button("Back to plan").click()
    page.get_by_role("slider", name="Damaged units").press("ArrowRight")
    expect(amount).to_have_text("₹1,45,962")
    button("Review").first.click()
    expect(page.get_by_role("dialog")).to_contain_text("₹49,230")
    button("Back to plan").click()
    page.get_by_role("slider", name="Truck rate").press("End")
    expect(amount).to_have_text("₹0")
    expect(button("Review")).to_have_count(0)
    button("Reset").click()
    expect(amount).to_have_text("₹1,53,162")
    button("Exit simulation").click()
    with page.expect_download() as download:
        button("Download plan CSV").click()
    assert "56430" in download.value.path().read_text()
    assert not errors, errors
    page.close()
    print(f"Passed standalone demo at {width}px", flush=True)


if __name__ == "__main__":
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv("CHROME_PATH"))
        for width in [1440, 390, 320]:
            exercise(browser, Path(sys.argv[1]).resolve(), width)
        browser.close()
