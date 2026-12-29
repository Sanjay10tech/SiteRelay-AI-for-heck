"""Run against a built, running app using an isolated browser and fictional data."""

import os

from playwright.sync_api import expect, sync_playwright

url = os.getenv("APP_TEST_URL", "http://127.0.0.1:8000")


def exercise(browser, width):
    page = browser.new_page(viewport={"width": width, "height": 880}, reduced_motion="reduce")
    page.set_default_timeout(7000)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.goto(url)
    page.get_by_role("button", name="Explore demo", exact=True).click()

    def btn(name):
        return page.get_by_role("button", name=name, exact=True)

    d = page.get_by_role("dialog")

    def nav(name):
        if width < 1001:
            btn("Open menu").click()
        page.get_by_role("link", name=name, exact=True).click()
        expect(page.locator(".crumb strong")).to_have_text(name)
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")

    expect(page.locator(".amount")).to_have_text("₹1,53,162", timeout=15000)
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    expect(btn("Review")).to_have_count(5)
    btn("Filter routes by Oakwood Heights").click()
    expect(btn("Review")).to_have_count(2)
    btn("Clear site selection").click()
    btn("Expand site network").click()
    expect(d).to_contain_text("Site network")
    d.get_by_role("button", name="Filter routes by Metro Square").click()
    d.get_by_role("button", name="Show 2 transfers").click()
    expect(btn("Review")).to_have_count(2)
    btn("Clear site selection").click()
    btn("Simulate changes").click()
    btn("Add 10 damaged units").click()
    expect(page.locator(".amount")).to_have_text("₹1,45,962")
    expect(page.locator(".saving-caption")).to_contain_text("₹7,200 less")
    btn("Review").first.click()
    expect(d).to_contain_text("₹49,230")
    expect(btn("Approve transfer")).to_have_count(0)
    btn("Back to plan").click()
    page.get_by_role("slider", name="Truck rate").press("End")
    expect(page.locator(".amount")).to_have_text("₹0")
    expect(btn("Review")).to_have_count(0)
    btn("Exit simulation").click()
    expect(page.locator(".amount")).to_have_text("₹1,53,162")
    page.keyboard.press("Control+k")
    search = d.get_by_role("textbox")
    search.fill("TMT steel savings")
    search.press("Enter")
    expect(d).to_contain_text("₹56,430")
    page.keyboard.press("Escape")
    if width > 1000:
        btn("Present").click()
        expect(btn("Exit view")).to_be_visible()
        page.keyboard.press("Escape")
        expect(btn("Present")).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    with page.expect_download() as download:
        btn("Download plan CSV").click()
    assert "56430" in download.value.path().read_text()
    page.get_by_label("Filter by site").select_option("oak")
    expect(btn("Review")).to_have_count(2)
    page.get_by_label("Filter by site").select_option("")
    btn("Review").first.click()
    expect(d).to_contain_text("₹56,430")
    btn("Approve transfer").click()
    expect(page.locator("h1")).to_have_text("Transfers")
    btn("Transfer slip").click()
    expect(d).to_contain_text("रॉड")
    btn("English").click()
    expect(d).to_contain_text("80 rods")
    btn("Close").click()
    btn("Dispatch").click()
    btn("Confirm dispatch").click()
    btn("Receive").click()
    btn("Confirm receipt").click()
    expect(page.locator(".shipment .badge")).to_have_text("Received")
    page.reload()
    expect(page.locator(".shipment .badge")).to_have_text("Received")
    nav("Inventory")
    page.get_by_label("Find material").fill("TMT")
    expect(page.locator("tbody tr")).to_have_count(2)
    expect(page.locator("tbody")).to_contain_text("125 rods")
    nav("Overview")
    expect(page.locator(".amount")).to_have_text("₹96,732")
    btn("Scan bill").click()
    btn("Try sample bill").click()
    expect(d.locator(".receipt-line")).to_have_count(3, timeout=30000)
    expect(d.locator('input[type="number"]').first).to_have_value("25")
    d.get_by_role("checkbox").last.check()
    btn("Confirm delivery").click()
    expect(page.locator("h1")).to_have_text("Inventory")
    expect(page.locator("tbody")).to_contain_text("345 bags")
    btn("Update stock").click()
    d.locator('[name="blocked"]').fill("12")
    btn("Save stock").click()
    expect(page.locator("tbody")).to_contain_text("12 damaged")
    nav("Optimizer")
    page.get_by_label("Loading fee").fill("1000000")
    expect(page.locator(".rategrid h2")).to_have_text("₹0")
    btn("Apply rates").click()
    expect(page.locator(".simulator")).not_to_contain_text("Preview")
    expect(page.get_by_text("No profitable routes")).to_be_visible()
    nav("Sites")
    btn("Add site").click()
    d.locator("[name=name]").fill("Building 5")
    d.locator("[name=area]").fill("Indore")
    for field in d.locator('input[type="number"]').all():
        field.fill("7")
    d.get_by_role("button", name="Add site").click()
    expect(page.locator(".site-grid")).to_contain_text("Building 5")
    nav("Inventory")
    btn("New material").click()
    for field, val in [
        ("name", "Tile"),
        ("spec", "C21"),
        ("unit", "boxes"),
        ("capacity", "40"),
        ("price", "390"),
    ]:
        d.locator(f'[name="{field}"]').fill(val)
    btn("Add material").click()
    btn("Catalog").click()
    expect(page.locator(".catalog-row").last).to_contain_text("C21")
    nav("Activity log")
    expect(page.locator(".logrow").first).to_contain_text("C21")
    nav("Settings")
    btn("Reset demo").click()
    d.get_by_role("button", name="Reset demo").click()
    expect(page.locator(".amount")).to_have_text("₹1,53,162")
    btn("Update stock").click()
    btn("Use a site message instead").click()
    btn("Try a damaged stock report").click()
    btn("Preview impact").click()
    expect(d).to_contain_text("₹7,200")
    btn("Confirm update").click()
    expect(page.locator(".amount")).to_have_text("₹1,45,962")
    assert not errors, errors
    page.close()
    print(f"Passed SiteRelay browser workflow at {width}px", flush=True)


if __name__ == "__main__":
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, executable_path=os.getenv("CHROME_PATH"))
        for width in [1440, 390]:
            exercise(browser, width)
        browser.close()
