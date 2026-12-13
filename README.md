# SDM 2026 Game

[Play Signal Garden](https://sdm-2026-game.onrender.com/) · [Check server health](https://sdm-2026-game.onrender.com/health)

Grow 12 flowers in two minutes with a friend or a bot. No installation needed.

The free Render server sleeps when idle. The first visit can take 50 seconds or longer. Rooms are stored in memory, so create a new room if the server restarts.

## Local setup

Install Node.js 22.18 or newer, then run:

```sh
npm ci
npm run dev
```

Open <http://localhost:3000>. Set the `PORT` environment variable to use a different port. Press Ctrl+C to stop the server.

## Checks

- `npm test` runs the automated tests.
- `npm run check` runs ESLint, TypeScript type checking, and the tests.

The development entry point and HTTP server are in `src/`. Tests are in `test/`.

## How to play Signal Garden

Create a garden, then share the six-character room code with a friend on the same server. They enter it and choose Join room. For solo play choose Add bot. The host starts the round.

Controls for both players are identical. Click or tap the tile matching their own symbol. When both match, a flower opens. A wrong tile clears both matches and costs five seconds. Grow 12 flowers in 120 seconds to win together. The host can start another round after a win or loss.

Rooms live in memory on one server. Refreshing the same tab resumes a seat. Leaving a room does not free the seat, so create another room to change partners. Inactive rooms expire after 15 minutes. A restart clears all rooms.
