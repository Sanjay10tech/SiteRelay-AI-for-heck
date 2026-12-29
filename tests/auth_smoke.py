"""Browser checks for the local account server and the optional offline HTML file."""

import os
import sys
from pathlib import Path
from uuid import uuid4

from playwright.sync_api import expect, sync_playwright


def check(browser, width, archive=None):
    email = f"tester.{uuid4().hex[:12]}@example.test"
    password = "Stock test 2026"
    errors = []
    context = browser.new_context(
        viewport={"width": width, "height": 844},
        reduced_motion="reduce" if width < 500 else "no-preference",
        offline=bool(archive),
    )
    page = context.new_page()
    page.set_default_timeout(9000)
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.goto(archive.as_uri() if archive else os.getenv("APP_TEST_URL", "http://127.0.0.1:8000"))

    def button(name):
        return page.get_by_role("button", name=name, exact=True)

    def enter():
        page.locator("#access-email").fill(email)
        page.locator("#password").fill(password)

    def exit_workspace():
        if not archive:
            button("Account").click()
        button("Sign out").click()
        expect(page.locator("h1")).to_have_text("Welcome back")

    expect(page.locator("h1")).to_have_text("Welcome back")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    if width >= 500:
        button("Pause animation").click()
        assert page.locator(".yard-truck").first.evaluate(
            "el=>el.getAnimations()[0].playState==='paused'"
        )
        button("Play animation").click()
    else:
        expect(button("Pause animation")).to_have_count(0)
        assert page.locator(".yard-truck").first.evaluate("el=>el.getAnimations().length===0")
    if archive:
        button("Sign in").click()
        expect(page.locator("h1")).to_have_text("Field tools")
        exit_workspace()
    button("Create account").click()
    enter()
    button("Show password").click()
    expect(page.locator("#password")).to_have_attribute("type", "text")
    button("Hide password").click()
    page.locator("#confirm").fill("wrong password")
    button("Create account").click()
    expect(page.get_by_role("alert")).to_contain_text("do not match")
    page.locator("#confirm").fill(password)
    button("Create account").click()
    if not archive:
        expect(page.locator("h1")).to_have_text("Welcome to SiteRelay")
        button("Add site").click()
        dialog = page.get_by_role("dialog")
        dialog.locator("[name=name]").fill("Private Works")
        dialog.locator("[name=area]").fill("Rau")
        dialog.get_by_role("button", name="Add site", exact=True).click()
        expect(dialog).to_have_count(0)
        page.reload()
        expect(button("Add material")).to_be_visible()
        second = page.context.new_page()
        second.goto(page.url)
        expect(second.get_by_role("button", name="Add material", exact=True)).to_be_visible()
    exit_workspace()
    if not archive:
        expect(second.locator("h1")).to_have_text("Welcome back")
        second.close()
    enter()
    page.locator("#password").fill("Wrong password")
    button("Sign in").click()
    expect(page.get_by_role("alert")).to_be_visible()
    enter()
    button("Sign in").click()
    if not archive:
        expect(button("Add material")).to_be_visible()
        if width < 1001:
            button("Open menu").click()
        page.get_by_role("link", name="Sites", exact=True).click()
        expect(page.locator("main")).to_contain_text("Private Works")
    else:
        expect(page.locator("h1")).to_have_text("Field tools")
    exit_workspace()
    button("Explore demo").click()
    if not archive:
        expect(page.locator(".amount")).to_have_text("₹1,53,162", timeout=12000)
        button("Sign in").click()
        expect(page.locator("h1")).to_have_text("Welcome back")
    else:
        exit_workspace()
        page.reload()
        enter()
        button("Sign in").click()
        expect(page.get_by_role("alert")).to_be_visible()
    assert not errors, errors
    print("Login checks passed", width, "offline" if archive else "server", flush=True)
    context.close()


if __name__ == "__main__":
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv("CHROME_PATH"))
        for width in [1440, 390]:
            check(browser, width)
            if len(sys.argv) > 1:
                check(browser, width, Path(sys.argv[1]).resolve())
        browser.close()
