# SDM 2026 Game

[Play The Last 10 Minutes](https://sdm-2026-game.onrender.com/) · [Check server health](https://sdm-2026-game.onrender.com/health)

The free Render server sleeps when idle. The first visit can take 50 seconds or longer. Rooms are stored in memory, so create a new room if the server restarts.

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
- `npm run check` runs ESLint, TypeScript type checking, and the tests.

The development entry point and HTTP server are in `src/`. Tests are in `test/`.

## How to play The Last 10 Minutes

Try **Practice both roles** on the home screen for an untimed example. In the game the strip above the room shows your job. When a clue arrives, select the glowing lock and use the controls below the scene. A win earns one star, with an extra star for no mistakes and another for no hints.

Choose **Create room**. Share the six-character room code with a friend, who enters it and selects **Join room**. Or choose **Add bot** to play solo. The host starts the clock with **Enter the manor**.

The host searches the library and the partner explores the basement. Use the diamond markers to examine objects. One player follows a riddle to uncover evidence, then presses **Send evidence**. The other player combines that evidence with the instructions on their lock. You can discuss clues by voice or play without a microphone.

Use the on-screen keys to enter four characters and **Try combination**. A mistake costs both players ten seconds. A shared hint costs fifteen seconds once per puzzle. Each lock reverses your roles. Open all four before the ten-minute clock expires, or both players lose. The host can replay with new clues. Sound is optional.

The bot takes the basement seat and uses the same actions as a human. It waits for shared evidence before attempting a lock. Refresh in the same tab to resume. To switch partners, start a new room. Rooms expire after fifteen minutes without activity and disappear on server restart.
