# SDM 2026 Game

Starter project for a two-player cooperative browser game.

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
