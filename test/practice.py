"""With npm run dev running, use Python Playwright and Chromium to test practice."""

from os import getenv
from shutil import which
from playwright.sync_api import sync_playwright


def practice(page):
    page.goto("http://127.0.0.1:" + getenv("PORT", "3000"))
    page.click("#practice")
    assert not page.is_visible("#minuteWarning")
    page.keyboard.press("Escape")
    assert not page.is_visible("#lesson")
    page.click("#practice")
    for wrong, right in [("Clock", "Journal"), (None, "Send evidence"),
                         ("4173", "3714"), (None, "Finish practice")]:
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        choices = page.locator("#choices")
        if wrong:
            choices.get_by_text(wrong).click()
            assert page.inner_text("#retry")
        choices.get_by_text(right).click()
    assert not page.is_visible("#lesson")
    assert not page.evaluate("sessionStorage.manor")
    assert page.is_visible('[data-action="create"]')


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which("chromium"))
    for width in (320, 375, 390, 1240):
        tab = browser.new_page(viewport={"width": width, "height": 850})
        practice(tab)
        tab.click('[data-action="create"]')
        tab.wait_for_selector("#code")
        tab.click("#leave")
        assert tab.evaluate("document.querySelector('#leaveDialog').scrollWidth <= innerWidth")
        tab.click("#confirmLeave")
        tab.wait_for_selector("#practice")
        assert not tab.evaluate("sessionStorage.manor")
        tab.close()
    browser.close()
