"""Two independent browser sessions follow an invite and correct a keypad typo."""
import re

from playwright.sync_api import expect

from gameplay import run, solve


def journey(host, guest, server):
    url = server.stdout.readline().strip()
    host.goto(url)
    host.click('[data-action="create"]')
    expect(host.locator("#code")).to_have_text(re.compile(r"^[A-F0-9]{6}$"))
    code = host.inner_text("#code")
    host.context.grant_permissions(["clipboard-read", "clipboard-write"], origin=url)
    host.get_by_role("button", name="Copy invite link").click()
    expect(host.locator("#copyStatus")).to_have_text("Invite link copied.")
    host.wait_for_function(
        "expected => navigator.clipboard.readText().then(text => text === expected)",
        arg=f"{url}/#room={code}")
    invite = host.evaluate("navigator.clipboard.readText()")
    assert invite == f"{url}/#room={code}", (invite, url, code)

    requests = []
    guest.on("request", lambda request: requests.append(request.url))
    guest.goto(invite)
    expect(guest.locator("#joinCode")).to_have_value(code)
    expect(guest.locator("#joinForm")).to_be_visible()
    assert not guest.evaluate("sessionStorage.manor")
    assert not any("action=join" in request for request in requests)
    expect(host.locator("#seatReady")).to_contain_text("Waiting")

    guest.get_by_role("button", name="Join room").click()
    expect(guest.locator("#code")).to_have_text(code)
    assert guest.evaluate("sessionStorage.manor")
    expect(host.locator("#seatReady")).to_contain_text("Human partner ready")
    host.click("#start")
    host.click('[data-object="Journal"]')
    host.click("#share")
    expect(guest.locator("#evidence")).to_be_visible()
    answer = solve("Safe", guest.inner_text("#evidence"))
    guest.click('[data-object="Safe"]')
    wrong = next(key.inner_text() for key in guest.locator("#keys button").all()
                 if key.inner_text() != answer[-1])
    guest.keyboard.type(answer[:3] + wrong)
    expect(guest.locator("#answer")).to_have_text(answer[:3] + wrong)
    guest.keyboard.press("Backspace")
    expect(guest.locator("#answer")).to_have_text(answer[:3] + "_")
    guest.keyboard.type(answer[-1])
    expect(guest.locator("#answer")).to_have_text(answer)
    for seat in (host, guest):
        expect(seat.locator("#time")).to_have_text("10:00")
        expect(seat.locator("#feedback")).to_be_empty()
    guest.click("#submit")
    for seat in (host, guest):
        expect(seat.locator("#progress")).to_contain_text("Lock 2 / 4")
        expect(seat.locator("#time")).to_have_text("10:00")
        expect(seat.locator("#penalties")).to_be_empty()


if __name__ == "__main__":
    run(journey)
