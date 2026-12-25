# SDM 2026 Game

[Play The Last 10 Minutes](https://sdm-2026-game.onrender.com/) · [Check server health](https://sdm-2026-game.onrender.com/health)

See the [final submission checklist](docs/submission.md) before emailing the instructor.

The free Render server sleeps when idle. The first visit can take 50 seconds or longer. Rooms are stored in memory, so create a new room if the server restarts.

After Render wakes, `GET /health` includes its deployed Git commit when Render provides `RENDER_GIT_COMMIT`. Compare that value with `git rev-parse origin/main` after fetching main to confirm the public game is current. If the commit field is absent, the deployment revision is not available from the runtime.

If a deploy breaks the public game, follow the [Render rollback runbook](docs/render-rollback.md).

The Last 10 Minutes is a cooperative escape room for two players in separate browsers.

## Local setup

Install Node.js 22.18 or newer, then run:

```sh
npm ci
npm run dev
```

Open <http://localhost:3000>. Set the `PORT` environment variable to use a different port. Press Ctrl+C to stop the server.

## Checks

- `npm test` runs the automated tests.
- Optional browser test with Python Playwright and Chromium installed: run `python3 test/practice.py` while the development server is running on port 3000.
- Run `python3 test/invitation_keypad.py` to check two independent browser sessions joining through an invitation and correcting a keypad answer. The test starts its own server.
- `npm run check` runs ESLint, TypeScript type checking, and the tests.

The development entry point and HTTP server are in `src/`. Tests are in `test/`.
See [Two-seat game state flow](docs/game-state.md) for how actions, clues and seat-specific views move through the server.

Before submitting, run `node --use-env-proxy scripts/release-check.ts` with Node 24 and an authenticated GitHub CLI. It waits up to 90 seconds for the public page and `/health` to answer while Render wakes, compares a valid deployed commit with current `main`, then downloads and runs the professor's current evaluator with a 120-second subprocess timeout. A missing deployment commit is reported as unknown; a known older commit fails the check. The proxy flag supports environments that require an HTTP proxy. The command prints each check that has not earned full points and exits with an error until all automatic checks pass. This does not replace the instructor's game-quality review.

To retain a dated local copy of the official automatic report, run `node --use-env-proxy scripts/save-evaluator-report.ts` with Node 24 and an authenticated GitHub CLI. It writes `reports/evaluator-<UTC timestamp>.json` with the repository URL, game URL, full report and a `missingChecks` list. The `reports/` directory is ignored by Git; inspect the file before sharing it.

## How to play The Last 10 Minutes

Sound starts off by default. This browser remembers your choice when local storage is available. If enabled, audio starts after your first click, tap or keyboard button activation.

Try **Practice both roles** on the home screen for an untimed example. In the game the strip above the room shows your job. When a clue arrives, select the glowing lock and use the controls below the scene. A win earns one star, with an extra star for no mistakes and another for no hints.

Choose **Create room**. If the server has reached its 500-room limit, you can still join an existing room with a free seat or try creating one later. Share the six-character code or choose **Copy invite link**. The link prefills the code without sharing your seat or replacing an active room. Your friend still selects **Join room**. Or choose **Add bot** to play solo. The host starts the clock with **Enter the manor**.

Below the timer, the four numbered locks show which are open, which is current and which are still ahead. Reloading restores the same progress.

The host searches the library and the partner explores the basement. Use the diamond markers to examine objects. A check mark shows the Finder which objects they have inspected. Select them again to revisit them. Marks reset on each new lock, replay or reload. One player follows a riddle to uncover evidence, then presses **Send evidence**. The other player combines that evidence with the instructions on their lock. You can discuss clues by voice or play without a microphone.

Use Tab and Shift+Tab to move between controls, Enter to activate buttons and the arrow keys to adjust clock selectors. Escape closes practice. At 60 seconds or less, **Final minute** appears under the timer even with sound off. Screen readers receive the warning, role, lock and shared evidence updates without a countdown announcement every second.

During a live round, select **Review controls** for instructions for your current role. The shared timer continues while the help dialog is open. Close it with Escape or **Back to game** to return to the round.

After each wrong attempt, both players see the lock number, round mistake count and ten-second penalty. The message clears when the team advances.

On the results screen, either player can select **Copy result** to share the outcome, opened locks and rating. If clipboard access is blocked, the summary appears selected for manual copying. It never includes the room code or private clues.

The journal may contain burial dates or compass bearings. The portrait may show a single mark per stone or pairs with a missing mark. The Finder sends the evidence and the Solver reads the rule on their own screen. Replay refreshes the evidence for every lock.

For the mirrored clock, drag the short gold hand for hours and the long ivory hand for minutes, or use the keyboard selectors. Tap **−1 min** or **+1 min** to adjust just the minute. Moving between 59 and 00 keeps the selected hour. Choose **Set time**. **Reset** returns to 12:00. For other locks, type four characters in either case or tap the keypad. Backspace removes one character. Select **Try combination** to submit. Use **Delete last** to undo one character or **Clear** to start over. Only a submitted mistake costs both players ten seconds. Confirm **Reveal hint** to spend fifteen seconds once per puzzle. Cancel or press Escape to decline. The clock keeps running while you decide. Each lock reverses your roles. Open all four before the ten-minute clock expires, or both players lose. The host can replay with new clues. Sound is optional.

After escape or timeout, both players see separate totals for seconds lost to mistakes and hints. Each replay starts with zero penalties.

The bot takes the basement seat and uses the same actions as a human. It waits for shared evidence before attempting a lock. Refresh in the same tab to resume. To switch partners, start a new room. Rooms expire after fifteen minutes without activity and disappear on server restart.

### Recovering a game

Choose **Leave** and then **Leave room** to clear your saved seat. Choose **Stay** or press Escape to keep playing. The clock keeps running while the dialog is open.

Keep the original tab open. When a connection drops, the game retries automatically. Refreshing that tab restores your seat from its session key. If the saved room data is damaged, the game clears that entry and shows a notice so you can create or join a room again. The clock keeps running. Check the current lock after reconnecting because failed actions are never automatically resubmitted. WebSocket interruptions fall back to HTTP polling.

When a guest confirms leaving the lobby, the server frees their seat immediately for a replacement. If the request cannot reach the server, the usual inactivity timeout applies.

Each lobby seat explains its first role and the swap after the first lock. The host sees whether a human partner or bot is ready before entering the manor.

A partner appears disconnected after 15 seconds without contact. During a round both seats stay reserved. Outside active play a guest inactive for two minutes loses the seat and can rejoin with the room code if it is free. The host seat stays private. Rooms expire after 15 minutes without either player or when the server restarts.

If your saved seat is rejected or the room disappears, the lobby explains what happened once. Create a new room or rejoin an available room with a valid code.

Run `python3 test/recovery.py` from the repository root with the browser dependencies listed below. The test starts its own loopback server and checks damaged saves, network loss, seat restoration, evidence sharing and expiry notices. On pull requests, the **Verify session recovery** step in the gameplay job runs the same test. Failed assertions save host and guest screenshots in `browser-results/`.

### Action retries

Each seat has its own sequence number. The browser sends the latest `seq`, round `id` and lock `step` for start, bot changes, evidence, hints and answers. Only accepted actions advance the sequence, including a valid wrong answer. Replaying a request cannot charge a second penalty. Refresh an older tab after a deployment to load the new protocol.

- HTTP 400 indicates malformed parameters. Correct the request before retrying.
- HTTP 409 indicates stale state or an unavailable action. Wait for automatic sync, check the lock and only submit again if still needed.
- Each player can attempt eight gameplay actions per rolling second. HTTP 429 includes `Retry-After: 1`. Wait one second before trying again. Room creation, joining and recovery polling are separate from this limit.

After an interrupted request, sync first. Never automatically resubmit a move with a fresh sequence number.

### Two-player browser regression test

After `npm ci`, install Python Playwright with `python3 -m pip install playwright==1.62.0` and run `python3 -m playwright install chromium`. Run `python3 test/gameplay.py` from the repository root. The test starts its own loopback server on an available port and uses system Chromium when available.

The two players solve randomized clues through the UI. A controlled server clock makes the timeout repeatable. Both sessions check victory, timeout and replay. On failure inspect the assertion log and screenshots in `browser-results/`. The gameplay job uploads these screenshots for seven days on failed PR runs.

The same gameplay command runs a two-player round with a shared hint, a wrong safe code and a successful retry. It checks both penalty totals at timeout, then verifies that replay resets the timer and lock progress while keeping each browser’s sound setting.

Run `python3 test/accessibility.py` for the two-player keyboard test and 320px and 375px layout checks.
