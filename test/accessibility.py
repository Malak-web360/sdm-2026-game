"""Play both seats with the keyboard and check narrow viewports."""
from playwright.sync_api import expect
from gameplay import check_lock, run, solve


def layout(page):
    for width, height in ((320, 760), (375, 760), (768, 1024), (820, 1180), (1024, 768)):
        page.set_viewport_size({"width": width, "height": height})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        problems = page.locator("button:visible, input:visible, select:visible, .spot span:visible").evaluate_all("""
          elements => elements.filter(el => {
            const b = el.getBoundingClientRect();
            const parent = el.closest("#scene, #hero") || document.documentElement;
            const area = parent.getBoundingClientRect();
            return b.left < area.left || b.right > area.right ||
              b.top < area.top || b.bottom > area.bottom ||
              (!el.matches("span") && (b.width < 44 || b.height < 44));
          }).map(el => el.outerHTML)
        """)
        assert not problems, ((width, height), problems)
        overlaps = page.locator("button:visible, input:visible, select:visible").evaluate_all("""
          elements => elements.flatMap((first, index) => elements.slice(index + 1)
            .filter(second => {
              const a = first.getBoundingClientRect();
              const b = second.getBoundingClientRect();
              return a.left < b.right && a.right > b.left &&
                a.top < b.bottom && a.bottom > b.top;
            }).map(second => [first.outerHTML, second.outerHTML]))
        """)
        assert not overlaps, ((width, height), overlaps)


def tab_to(page, target):
    expect(target).to_be_visible()
    for _ in range(32):
        if target.evaluate("el => el === document.activeElement"):
            assert target.evaluate("el => getComputedStyle(el).outlineStyle !== 'none'")
            return
        page.keyboard.press("Tab")
    raise AssertionError(f"Cannot tab to {target}")


def activate(page, selector):
    tab_to(page, page.locator(selector))
    page.keyboard.press("Enter")


def check_tracker(page, number):
    tracker = page.get_by_role("list", name="Lock progress")
    states = ["Open"] * (number - 1) + ["Current"] + ["Ahead"] * (4 - number)
    expect(tracker.get_by_role("listitem")).to_have_text(
        [f"Lock {i} {state}" for i, state in enumerate(states, 1)]
    )
    expect(tracker.locator('[aria-current="step"]')).to_have_text(f"Lock {number} Current")


def play(host, guest, server):
    url = server.stdout.readline().strip()
    for page in (host, guest):
        page.set_default_timeout(8000)
        page.goto(url)
        layout(page)
    activate(host, '[data-action="create"]')
    expect(host.locator("#code")).to_be_visible()
    expect(host.locator("#seatGuide")).to_contain_text("first role is Finder")
    expect(host.locator("#seatGuide")).to_contain_text("become Solver")
    expect(host.locator("#seatReady")).to_contain_text("Waiting")
    layout(host)
    tab_to(guest, guest.locator("input"))
    guest.keyboard.type(host.inner_text("#code"))
    activate(guest, "form button")
    expect(guest.locator("#seatGuide")).to_contain_text("first role is Solver")
    expect(guest.locator("#seatGuide")).to_contain_text("become Finder")
    expect(host.locator("#seatReady")).to_contain_text("Human partner ready")
    layout(guest)
    activate(host, "#start")
    locks = [("Journal", "Safe"), ("Safe", "Clock"),
             ("Portrait", "Switches"), ("Door", "Books")]
    for number, (source, lock) in enumerate(locks, 1):
        finder, solver = (host, guest) if number % 2 else (guest, host)
        check_lock(finder, solver, number)
        if number == 3:
            guest.reload()
            check_lock(finder, solver, number)
        for page in (host, guest):
            check_tracker(page, number)
        for page, role in [(finder, "Finder"), (solver, "Solver")]:
            expect(page.locator("#updates")).to_contain_text(f"Lock {number} of 4. {role}")
            expect(page.locator("#time")).to_have_attribute("aria-live", "off")
        activate(finder, f'[data-object="{source}"]')
        expect(solver.locator("#evidence")).to_be_hidden()
        layout(finder)
        activate(finder, "#share")
        for page in (finder, solver):
            expect(page.locator("#evidence")).to_be_visible()
        clue = solver.text_content("#evidence")
        assert clue == finder.text_content("#evidence")
        for page in (host, guest):
            expect(page.locator("#updates")).to_contain_text(clue)
        activate(solver, f'[data-object="{lock}"]')
        layout(solver)
        delete = solver.locator("#deleteLast")
        if lock == "Clock":
            expect(delete).to_be_hidden()
            minus = solver.get_by_role("button", name="Subtract one minute")
            plus = solver.get_by_role("button", name="Add one minute")
            for width in (320, 375):
                solver.set_viewport_size({"width": width, "height": 760})
                for control, value in [(minus, 59), (plus, 0)]:
                    control.click()
                    expect(solver.locator("#minute")).to_have_value(str(value))
                    expect(solver.locator("#minuteHand")).to_have_attribute(
                        "transform", f"rotate({value * 6})"
                    )
                    expect(solver.locator("#hour")).to_have_value("12")
            minus.press("Enter")
            expect(solver.locator("#minute")).to_have_value("59")
            solver.click("#clear")
            expect(solver.locator("#minute")).to_have_value("0")
            answer = solve(lock, clue)
            for selector, value in [("#hour", int(answer[:2]) - 1), ("#minute", int(answer[2:]))]:
                tab_to(solver, solver.locator(selector))
                solver.keyboard.press("Home")
                for _ in range(value):
                    solver.keyboard.press("ArrowDown")
        else:
            expect(delete).to_be_disabled()
            answer = solve(lock, clue)
            output = solver.locator("#answer")
            solver.keyboard.type("!" + ("z" if lock == "Safe" else "0"))
            expect(output).to_have_text("____")
            solver.keyboard.type(answer.lower() + answer[0])
            expect(output).to_have_text(answer)
            solver.keyboard.press("Backspace")
            expect(output).to_have_text(answer[:3] + "_")
            expect(solver.locator("#submit")).to_be_disabled()
            solver.click("#hint")
            solver.keyboard.type(answer[-1])
            solver.keyboard.press("Backspace")
            solver.keyboard.press("Escape")
            expect(output).to_have_text(answer[:3] + "_")
            solver.click("#clear")
            for char in answer:
                tab_to(solver, solver.locator("#keys").get_by_role("button", name=char, exact=True))
                solver.keyboard.press("Enter")
            expect(solver.locator("#submit")).to_be_enabled()
            activate(solver, "#deleteLast")
            expect(solver.locator("#answer")).to_have_text(answer[:3] + "_")
            expect(solver.locator("#submit")).to_be_disabled()
            tab_to(solver, solver.locator("#keys").get_by_role("button", name=answer[-1], exact=True))
            solver.keyboard.press("Enter")
            expect(solver.locator("#answer")).to_have_text(answer)
        activate(solver, "#submit")

    for page in (host, guest):
        expect(page.locator("#result")).to_have_text("You escaped together")
        layout(page)
    activate(host, "#again")
    check_lock(host, guest, 1)
    for page in (host, guest):
        check_tracker(page, 1)


def sound_preference(page, private, server):
    url = server.stdout.readline().strip()
    page.goto(url)
    toggle = page.locator("#sound")
    expect(toggle).to_have_attribute("aria-pressed", "false")
    toggle.press("Enter")
    expect(toggle).to_have_text("Sound on")
    page.reload()
    expect(toggle).to_have_attribute("aria-pressed", "true")
    assert not page.evaluate("Boolean(audio)")
    page.locator("#practice").press("Enter")
    page.wait_for_function("audio?.state === 'running'")
    page.keyboard.press("Escape")
    toggle.click()
    assert not page.evaluate("Boolean(audio)")
    page.reload()
    expect(toggle).to_have_text("Sound off")
    page.evaluate("localStorage.manorSound = 'bad'")
    page.reload()
    expect(toggle).to_have_attribute("aria-pressed", "false")

    private.add_init_script("""
        Object.defineProperty(window, 'localStorage', {
            get() { throw new DOMException('Blocked', 'SecurityError'); }
        })
    """)
    private.goto(url)
    button = private.locator("#sound")
    button.click()
    expect(button).to_have_text("Sound on")
    button.click()
    expect(button).to_have_text("Sound off")


if __name__ == "__main__":
    run(sound_preference)
    run(play)
