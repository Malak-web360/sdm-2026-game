"""Run against the local game with the same setup as practice.py."""
from os import getenv
from shutil import which
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which("chromium"))
    host = browser.new_page()
    guest = browser.new_page(viewport={"width": 390, "height": 850})
    for page in (host, guest):
        page.goto("http://127.0.0.1:" + getenv("PORT", "3000"))
    host.click('[data-action="create"]')
    expect(host.locator("#code")).to_be_visible()
    room_code = host.inner_text("#code")
    guest.fill("input", room_code)
    guest.click("form button")
    host.click("#start")
    expect(guest.locator("#room")).to_have_text("The Basement")
    prompt = guest.inner_text("#prompt")
    status = guest.locator("#connection")
    expect(status).to_have_text("Connected")
    guest.context.set_offline(True)
    expect(status).to_have_text("Offline")
    guest.route("**/mansion?*", lambda route: route.abort())
    guest.context.set_offline(False)
    expect(status).to_have_text("Reconnecting…")
    guest.unroute("**/mansion?*")
    expect(status).to_have_text("Connected")
    guest.reload()
    expect(guest.locator("#room")).to_have_text("The Basement")
    assert guest.inner_text("#prompt") == prompt
    assert not guest.is_visible("#evidence")
    host.reload()
    expect(host.locator("#room")).to_have_text("The Library")
    for spot in host.locator(".spot").all():
        spot.click()
        if host.is_visible("#share"):
            host.click("#share")
            break
    expect(guest.locator("#evidence")).to_be_visible()
    saved = guest.evaluate("sessionStorage.manor")
    for action in ("stay", "escape"):
        guest.click("#leave")
        expect(guest.locator("#stay")).to_be_focused()
        if action == "stay":
            guest.click("#stay")
        else:
            guest.keyboard.press("Escape")
        expect(guest.locator("#leave")).to_be_focused()
        expect(guest.locator("#prompt")).to_have_text(prompt)
        expect(guest.locator("#evidence")).to_be_visible()
        assert guest.evaluate("sessionStorage.manor") == saved
    guest.click("#leave")
    guest.click("#confirmLeave")
    expect(guest.locator("#practice")).to_be_visible()
    notice = guest.locator("#sessionNotice")
    expect(notice).to_be_empty()
    for code, reason in [(room_code, "seat"), ("missing", "room")]:
        guest.evaluate("""code => sessionStorage.setItem("manor",
            JSON.stringify({code, key: "expired"}))""", code)
        guest.reload()
        expect(notice).to_contain_text(reason)
        expect(notice).to_have_attribute("role", "alert")
        expect(notice).to_contain_text("Create a new room")
        assert guest.evaluate("sessionStorage.getItem('manor')") is None
        guest.reload()
        expect(notice).to_be_empty()
    guest.click('[data-action="create"]')
    expect(guest.locator("#code")).to_be_visible()
    browser.close()
