"""Run from the repository root with Node 24, Python Playwright and Chromium."""
from pathlib import Path
import re
from shutil import which
from subprocess import PIPE, Popen

from playwright.sync_api import expect, sync_playwright


def solve(lock, evidence):
    """Use only the solver's visible clues, independent of server answers."""
    lines = evidence.splitlines()
    if lock == "Safe" and "West" in evidence:
        compass = {row.split()[0]: row[-1] for row in lines}
        return "".join(compass[d] for d in ("West", "North", "East", "South"))
    if lock == "Safe":
        return "".join(row[-1] for row in sorted(lines))
    if lock == "Clock":
        hours, minutes = map(int, evidence.split()[-1].split(":"))
        hour, minute = divmod(720 - hours * 60 - minutes, 60)
        return f"{hour or 12:02}{minute:02}"
    if lock == "Switches" and "+" in evidence:
        return "".join(next(row[0] for row in lines if mark not in row)
                       for mark in ("Star", "Sun", "Moon", "Star"))
    if lock == "Switches":
        colors = {line.split()[-1]: line[0] for line in lines}
        return "".join(colors[mark] for mark in ("Moon", "Star", "Sun", "Moon"))
    if lock == "Books":
        return "".join(row.split("·")[1].strip()[0] for row in sorted(lines))
    raise ValueError(lock)


def set_clock(page, partner, answer):
    dial = page.locator("#dial")
    expect(dial).to_be_visible()
    dial.scroll_into_view_if_needed()
    box = dial.bounding_box()
    radius = box["width"] / 2
    x, y = box["x"] + radius, box["y"] + radius

    # Start with overlapping hands at noon, then drag each independently.
    for length, direction in [(42, 1), (69, -1)]:
        offset = radius * length / 110
        page.mouse.move(x, y - offset)
        page.mouse.down()
        page.mouse.move(x + direction * offset, y, steps=8)
        page.mouse.up()
    hour, minute = page.locator("#hour"), page.locator("#minute")
    expect(hour).to_have_value("3")
    expect(minute).to_have_value("45")
    page.click("#clear")
    expect(hour).to_have_value("12")
    expect(minute).to_have_value("0")
    # Generated mirror clues always have nonzero minutes.
    for count, remaining in enumerate(("09:50", "09:40"), 1):
        page.click("#submit")
        for seat in (page, partner):
            feedback = seat.locator('#feedback[role="status"]')
            expect(feedback).to_have_text(
                f"Lock 2 · Mistake {count} this round. You lost 10 seconds. Check the evidence and try again."
            )
            expect(seat.locator("#time")).to_have_text(remaining)
    hour.press("Home")
    minute.press("ArrowDown")
    expect(hour.locator("option:checked")).to_have_text("01")
    expect(minute.locator("option:checked")).to_have_text("01")
    hour.select_option(str(int(answer[:2])))
    minute.select_option(str(int(answer[2:])))


def check_lock(finder, solver, number):
    for page, role in [(finder, "Finder"), (solver, "Solver")]:
        expect(page.locator("#play")).to_be_visible()
        expect(page.locator("#progress")).to_contain_text(f"Lock {number} / 4")
        expect(page.locator("#role")).to_contain_text(role)
        expect(page.locator("#evidence")).to_be_hidden()
        expect(page.locator("#lock")).to_be_hidden()


def copy_room_code(host, url):
    code = host.locator("#code")
    copy = host.get_by_role("button", name="Copy room code")
    status = host.locator('#copyStatus[role="status"]')
    host.context.grant_permissions(["clipboard-read", "clipboard-write"], origin=url)
    copy.click()
    expect(status).to_have_text("Room code copied.")
    copied = host.evaluate("navigator.clipboard.readText()")
    assert copied == code.inner_text() and len(copied) == 6

    host.evaluate("navigator.clipboard.writeText('')")
    copy.focus()
    host.keyboard.press("Enter")
    expect(status).to_have_text("Room code copied.")
    assert host.evaluate("navigator.clipboard.readText()") == copied

    for clipboard in ("{ writeText: () => Promise.reject(new Error('Denied')) }",
                      "undefined"):
        host.evaluate(
            "Object.defineProperty(navigator, 'clipboard', "
            "{ configurable: true, value: " + clipboard + " })"
        )
        copy.click()
        expect(status).to_have_text(
            "Could not copy. Select and copy the room code manually."
        )
        expect(code).to_be_visible()
        code.hover()
        box = code.bounding_box()
        host.mouse.click(box["x"] + 20, box["y"] + box["height"] / 2, click_count=2)
        assert host.evaluate("getSelection().toString()") == copied
    host.evaluate("delete navigator.clipboard")
    return copied


def play(host, guest, server):
    url = server.stdout.readline().strip()
    for page in (host, guest):
        page.set_default_timeout(8000)
        page.goto(url)
    host.click('[data-action="create"]')
    expect(host.locator("#code")).to_be_visible()
    code = copy_room_code(host, url)
    guest.fill("input", code)
    guest.click("form button")
    host.click("#start")
    locks = [("Journal", "Safe"), ("Safe", "Clock"),
             ("Portrait", "Switches"), ("Door", "Books")]
    for number, (source, lock) in enumerate(locks, 1):
        finder, solver = (host, guest) if number % 2 else (guest, host)
        check_lock(finder, solver, number)
        for seat in (finder, solver):
            expect(seat.locator("#feedback")).to_be_empty()
            expect(seat.locator(".spot[aria-description]")).to_have_count(0)
        target = finder.locator(f'[data-object="{source}"]')
        other = finder.locator(f'.spot:not([data-object="{source}"])').first
        other.click()
        expect(other).to_have_accessible_description("Inspected")
        expect(other.locator("i")).to_have_text("✓")
        expect(target.locator("i")).to_have_text("◇")
        target.click()
        other.click()
        expect(target).to_have_accessible_description("Inspected")
        expect(finder.locator("#share")).to_be_hidden()
        target.click()
        expect(solver.locator("#evidence")).to_be_hidden()
        finder.click("#share")
        for page in (finder, solver):
            expect(page.locator("#evidence")).to_be_visible()
        clue = solver.text_content("#evidence")
        assert clue == finder.text_content("#evidence")
        solver.click(f'[data-object="{lock}"]')
        if lock == "Clock":
            set_clock(solver, finder, solve(lock, clue))
        else:
            for char in solve(lock, clue):
                solver.locator("#keys").get_by_role("button", name=char, exact=True).click()
        solver.click("#submit")

    for page in (host, guest):
        expect(page.locator("#result")).to_have_text("You escaped together")
        expect(page.locator("#stats")).to_contain_text("4 of 4 locks opened")
        expect(page.locator("#penalties")).to_have_text(
            "Time lost to mistakes: 20 seconds · Hints: 0 seconds"
        )
    summaries = []
    for page in (host, guest):
        page.context.grant_permissions(["clipboard-read", "clipboard-write"], origin=url)
        page.click("#copyResult")
        expect(page.locator("#resultCopyStatus")).to_have_text("Result copied.")
        summary = page.evaluate("navigator.clipboard.readText()")
        assert "You escaped together" in summary
        assert "Escape rating" in summary
        assert "4 of 4 locks opened" in summary
        assert code not in summary and clue not in summary
        summaries.append(summary)
    assert summaries[0] == summaries[1]
    guest.evaluate("Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText: () => Promise.reject(new Error('Denied'))}})")
    guest.click("#copyResult")
    expect(guest.locator("#resultCopyStatus")).to_contain_text("Could not copy")
    expect(guest.locator("#resultSummary")).to_be_visible()
    assert guest.locator("#resultSummary").evaluate(
        "el => el.selectionStart === 0 && el.selectionEnd === el.value.length")
    guest.evaluate("delete navigator.clipboard")
    for misses, hints, stars in ((0, 0, 3), (1, 0, 2),
                                  (0, 1, 2), (1, 1, 1)):
        expected = ("1 star for escaping · " +
                    ("No-mistake bonus missed" if misses else
                     "No-mistake bonus earned: +1 star") + " · " +
                    ("No-hint bonus missed" if hints else
                     "No-hint bonus earned: +1 star"))
        for page in (host, guest):
            actual = page.evaluate("""([misses, hints]) => {
                render({...state, misses, hints});
                return [document.querySelector('#stars').textContent,
                        document.querySelector('#ratingDetails').textContent];
            }""", [misses, hints])
            assert actual == ["★" * stars + "☆" * (3 - stars) + " · Escape rating",
                              expected]
    # Start replay outside the first round’s one-second action limit.
    print("advance 1", file=server.stdin, flush=True)
    host.click("#again")
    check_lock(host, guest, 1)
    for seat in (host, guest):
        expect(seat.locator(".spot[aria-description]")).to_have_count(0)
        expect(seat.locator("#resultCopyStatus")).to_be_empty()
        expect(seat.locator("#resultSummary")).to_be_hidden()
        expect(seat.locator("#resultSummary")).to_have_value("")
    host.click('[data-object="Journal"]')
    host.click("#share")
    expect(guest.locator("#hint")).to_be_visible()
    hints = []
    guest.on("request", lambda r: hints.append(r.url) if "action=hint" in r.url else None)
    dialog = guest.get_by_role("dialog", name="Reveal a shared hint?")
    for key in ("Escape", "Enter"):
        guest.locator("#hint").press("Enter")
        expect(dialog).to_contain_text("15 seconds")
        expect(guest.locator("#cancelHint")).to_be_focused()
        guest.keyboard.press(key)
        expect(guest.locator("#hint")).to_be_focused()
        expect(guest.locator("#time")).to_have_text("10:00")
        assert not hints
    host.click("#hint")
    guest.click("#hint")
    guest.click("#confirmHint")
    for page in (host, guest):
        expect(page.locator("#hintDialog")).not_to_be_visible()
        expect(page.locator("#hintText")).not_to_be_empty()
        expect(page.locator("#hint")).to_be_hidden()
        expect(page.locator("#time")).to_have_text("09:45")
    assert len(hints) == 1
    assert host.inner_text("#hintText") == guest.inner_text("#hintText")
    host.locator("#leave").focus()
    for seconds, clock in [(524, "01:01"), (1, "01:00"), (55, "00:05")]:
        print(f"advance {seconds}", file=server.stdin, flush=True)
        for page in (host, guest):
            expect(page.locator("#time")).to_have_text(clock)
            warning = page.locator('#minuteWarning[role="status"]')
            if clock == "01:01":
                expect(warning).to_be_empty()
            else:
                expect(warning).to_be_visible()
                expect(warning).to_have_text("Final minute")
                if clock == "01:00":
                    warning.evaluate("el => window.warningText = el.firstChild")
                else:
                    assert warning.evaluate("el => el.firstChild === window.warningText")
        expect(host.locator("#leave")).to_be_focused()
    print("timeout", file=server.stdin, flush=True)
    for page in (host, guest):
        expect(page.locator("#result")).to_have_text("Midnight has struck")
        expect(page.locator("#stars")).to_have_text("No escape rating this round")
        expect(page.locator("#ratingDetails")).to_have_text(
            "Win bonuses are awarded only after an escape.")
        expect(page.locator("#minuteWarning")).to_be_empty()
        expect(page.locator("#stats")).to_contain_text("0 of 4 locks opened")
        expect(page.locator("#penalties")).to_have_text(
            "Time lost to mistakes: 0 seconds · Hints: 15 seconds"
        )
        page.click("#copyResult")
        expect(page.locator("#resultCopyStatus")).to_have_text("Result copied.")
        summary = page.evaluate("navigator.clipboard.readText()")
        assert "Midnight has struck" in summary
        assert "0 of 4 locks opened" in summary
        assert "Escape rating" not in summary and "bonus" not in summary
        assert code not in summary
    host.click("#again")
    check_lock(host, guest, 1)
    for page in (host, guest):
        expect(page.locator("#time")).to_have_text("10:00")
        expect(page.locator("#minuteWarning")).to_be_empty()
        expect(page.locator("#hintText")).to_be_empty()
        expect(page.locator("#penalties")).to_be_empty()
        expect(page.locator("#ratingDetails")).to_be_empty()
        expect(page.locator("#resultCopyStatus")).to_be_empty()
        expect(page.locator("#resultSummary")).to_have_value("")


def combined_round(host, guest, server):
    """Round penalties belong to the team, but sound belongs to each browser."""
    url = server.stdout.readline().strip()
    for page in (host, guest):
        page.goto(url)
    guest.click("#sound")
    host.click('[data-action="create"]')
    expect(host.locator("#code")).to_be_visible()
    guest.fill("#joinCode", host.inner_text("#code"))
    guest.click("#joinForm button")
    host.click("#start")
    check_lock(host, guest, 1)
    for page, role in ((host, "Finder"), (guest, "Solver")):
        help_button = page.get_by_role("button", name="Review controls")
        help_button.focus()
        help_button.press("Enter")
        dialog = page.get_by_role("dialog", name="How to play this role")
        expect(dialog).to_contain_text(f"You are {role}")
        expect(dialog).to_contain_text("timer keeps running")
        page.keyboard.press("Escape")
        expect(dialog).not_to_be_visible()
        expect(help_button).to_be_focused()
    host.click('[data-object="Journal"]')
    host.click("#share")
    expect(guest.locator("#evidence")).to_be_visible()
    guest.click("#hint")
    guest.click("#confirmHint")
    for page in (host, guest):
        expect(page.locator("#hintText")).not_to_be_empty()
        expect(page.locator("#time")).to_have_text("09:45")

    guest.click('[data-object="Safe"]')
    answer = solve("Safe", guest.inner_text("#evidence"))
    wrong = str((int(answer[0]) + 1) % 10) + answer[1:]
    for attempt in (wrong, answer):
        for digit in attempt:
            guest.locator("#keys").get_by_role("button", name=digit, exact=True).click()
        guest.click("#submit")
        if attempt == wrong:
            for page in (host, guest):
                expect(page.locator("#feedback")).to_contain_text("10 seconds")
                expect(page.locator("#time")).to_have_text("09:35")

    check_lock(guest, host, 2)
    for page in (host, guest):
        expect(page.locator('#locks [aria-current="step"]')).to_have_text("Lock 2 Current")
        expect(page.locator("#feedback")).to_be_empty()
        expect(page.locator("#hintText")).to_be_empty()

    # Sync both seats before timeout so neither expires as an idle player.
    print("advance 570", file=server.stdin, flush=True)
    for page in (host, guest):
        expect(page.locator("#time")).to_have_text("00:05")
    guest.click("#help")
    expect(guest.locator("#helpDialog")).to_be_visible()
    print("advance 5", file=server.stdin, flush=True)
    for page in (host, guest):
        expect(page.locator("#result")).to_have_text("Midnight has struck")
        expect(page.locator("#helpDialog")).not_to_be_visible()
        expect(page.locator("#stats")).to_contain_text("1 of 4 locks opened")
        expect(page.locator("#penalties")).to_have_text(
            "Time lost to mistakes: 10 seconds · Hints: 15 seconds"
        )

    host.click("#again")
    check_lock(host, guest, 1)
    for page, sound in ((host, "false"), (guest, "true")):
        expect(page.locator('#locks [aria-current="step"]')).to_have_text("Lock 1 Current")
        expect(page.locator("#time")).to_have_text("10:00")
        expect(page.locator("#penalties")).to_be_empty()
        expect(page.locator("#sound")).to_have_attribute("aria-pressed", sound)


def run(play_round):
    with Popen(["node", "test/browser-server.mjs"], stdin=PIPE, stdout=PIPE,
               text=True) as server, sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(executable_path=which("chromium"))
            host = browser.new_context().new_page()
            guest = browser.new_context().new_page()
            errors = []
            for page in (host, guest):
                page.on("pageerror", lambda error: errors.append(str(error)))
            try:
                play_round(host, guest, server)
                assert not errors, errors
            except Exception:
                Path("browser-results").mkdir(exist_ok=True)
                for name, page in [("host", host), ("guest", guest)]:
                    page.screenshot(path=f"browser-results/{name}.png", full_page=True)
                raise
            finally:
                browser.close()
        finally:
            server.terminate()


def leave_room(page):
    leave = page.locator("#leave")
    saved = page.evaluate("sessionStorage.manor")
    assert saved
    for key in ("Escape", "Enter"):
        leave.press("Enter")
        dialog = page.get_by_role("dialog", name="Leave this room?")
        expect(dialog).to_be_visible()
        expect(dialog).to_contain_text("may not be able to rejoin")
        expect(dialog.get_by_role("button", name="Stay")).to_be_focused()
        page.keyboard.press(key)
        expect(leave).to_be_focused()
        assert page.evaluate("sessionStorage.manor") == saved
    leave.click()
    page.click("#confirmLeave")
    expect(page.locator("#practice")).to_be_visible()
    expect(page.locator("#sessionNotice")).to_be_empty()
    assert not page.evaluate("sessionStorage.manor")


def invitation(host, guest, server):
    url = server.stdout.readline().strip()
    host.context.grant_permissions(["clipboard-read", "clipboard-write"], origin=url)
    host.goto(url + "/#old")
    host.click('[data-action="create"]')
    expect(host.locator("#code")).to_be_visible()
    code = host.inner_text("#code")
    invite = host.get_by_role("button", name="Copy invite link")
    invite.press("Enter")
    expect(host.locator("#copyStatus")).to_have_text("Invite link copied.")
    link = host.evaluate("navigator.clipboard.readText()")
    assert link == f"{url}/#room={code}"

    host.evaluate("Object.defineProperty(navigator, 'clipboard', {value: undefined, configurable: true})")
    invite.click()
    expect(host.locator("#copyStatus")).to_contain_text("manually")
    host.evaluate("delete navigator.clipboard")
    host.click("#copyCode")
    expect(host.locator("#copyStatus")).to_have_text("Room code copied.")
    assert host.evaluate("navigator.clipboard.readText()") == code

    guest.goto(url + "/#room=ABCDEFextra")
    field = guest.locator("#joinCode")
    expect(field).to_have_value("")
    field.fill("123456")
    guest.goto(link)
    expect(field).to_have_value(code)
    guest.reload()
    expect(field).to_have_value(code)
    assert not guest.evaluate("sessionStorage.manor")
    guest.click("#joinForm button")
    expect(guest.locator("#code")).to_have_text(code)
    seat = guest.evaluate("sessionStorage.manor")
    other = "AAAAAA" if code != "AAAAAA" else "BBBBBB"
    guest.goto(url + "/#room=" + other)
    guest.reload()
    expect(guest.locator("#code")).to_have_text(code)
    assert guest.evaluate("sessionStorage.manor") == seat


def join_codes(host, guest, server):
    url = server.stdout.readline().strip()
    host.goto(url)
    guest.goto(url)
    guest.context.grant_permissions(["clipboard-read", "clipboard-write"], origin=url)
    requests = []
    guest.on("request", lambda request: requests.append(request.url))
    field = guest.get_by_role("textbox", name="Room code")
    join = guest.get_by_role("button", name="Join room")
    error = guest.locator('#joinError[role="alert"]')
    for invalid in ("", "123", "1234567", "12ZX34", "AA BB1"):
        field.fill(invalid)
        join.click()
        expect(field).to_be_focused()
        expect(field).to_have_attribute("aria-invalid", "true")
        expect(field).to_have_attribute("aria-describedby", "joinError")
        expect(error).to_contain_text("Enter a six-character room code")

    for index in range(2):
        for _ in range(10):
            host.get_by_role("button", name="Create room").click()
            room_code = host.locator("#code")
            expect(room_code).to_have_text(re.compile(r"^[A-F0-9]{6}$"))
            code = room_code.inner_text()
            if any(letter in code for letter in "ABCDEF"):
                break
            leave_room(host)
        else:
            raise AssertionError("Could not obtain a room code containing a letter")
        if index == 0:
            field.fill(code)
        else:
            guest.evaluate("(code) => navigator.clipboard.writeText(code)",
                           "  " + code.lower() + "  ")
            field.press("Control+v")
            expect(field).to_have_value("  " + code.lower() + "  ")
        expect(error).to_be_empty()
        expect(field).not_to_have_attribute("aria-invalid", "true")
        join.click()
        expect(guest.locator("#code")).to_have_text(code)
        expect(host.locator("#start")).to_be_visible()
        leave_room(guest)
        expect(host.locator("#bot")).to_be_visible()
        expect(host.locator("#start")).to_be_hidden()
        field.fill(code)
        join.click()
        expect(guest.locator("#code")).to_have_text(code)
        expect(host.locator("#start")).to_be_visible()
        leave_room(host)
        leave_room(guest)
    joins = [url for url in requests if "action=join" in url]
    assert len(joins) == 4, joins
    leaves = [url for url in requests if "action=leave" in url]
    assert len(leaves) == 4, leaves


def capacity(host, guest, server):
    url = server.stdout.readline().strip()
    host.set_viewport_size({"width": 390, "height": 850})
    host.goto(url)
    create = host.get_by_role("button", name="Create room")
    host.route("**/mansion?*", lambda route: route.fulfill(
        status=503, json={"error": "Service unavailable"}), times=1)
    create.click()
    expect(host.locator("#error")).to_contain_text("Could not reach the manor")

    # Fill only this isolated loopback server, which uses a controlled clock.
    for _ in range(500):
        room = host.request.post(url + "/mansion?action=create", headers={"X-Mansion": "1"})
        assert room.status == 200
    with host.expect_response("**/mansion?*") as blocked:
        create.click()
    assert blocked.value.status == 503
    assert blocked.value.headers["content-type"].startswith("application/json")
    assert blocked.value.json()["reason"] == "server_full"
    alert = host.locator('#createError[role="alert"]')
    expect(alert).to_be_visible()
    expect(alert).to_have_text("The server is full. Join an existing room or try again later.")
    expect(host.locator("#error")).to_be_empty()
    assert not host.evaluate("sessionStorage.manor")

    guest.goto(url)
    code = room.json()["code"]
    guest.fill("#joinCode", code)
    guest.click("#joinForm button")
    expect(guest.locator("#code")).to_have_text(code)

    print("expire", file=server.stdin, flush=True)
    assert server.stdout.readline().strip() == "expired"
    create.click()
    expect(host.locator("#code")).to_be_visible()
    expect(alert).to_be_empty()


def lobby_readiness(host, guest, server):
    url = server.stdout.readline().strip()
    host.goto(url)
    guest.goto(url)
    host.click('[data-action="create"]')
    expect(host.locator("#seatReady")).to_contain_text("Waiting")
    host.click("#bot")
    expect(host.locator("#seatReady")).to_contain_text("Bot ready")
    expect(host.locator("#start")).to_be_visible()
    host.click("#bot")
    expect(host.locator("#seatReady")).to_contain_text("Waiting")
    guest.fill("#joinCode", host.inner_text("#code"))
    guest.click("#joinForm button")
    expect(host.locator("#seatReady")).to_contain_text("Human partner ready")
    expect(host.locator("#start")).to_be_visible()


if __name__ == "__main__":
    run(play)
    run(lobby_readiness)
    run(combined_round)
    run(invitation)
    run(join_codes)
    run(capacity)
