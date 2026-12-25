# Two-seat game state flow

The HTTP server in `src/server.ts` serves the browser and passes `/mansion` actions to `src/mansion.ts`. The latter owns the in-memory rooms, seat keys, round deadline, step, penalties and puzzle solutions. Each browser in `src/mansion.html` stores only its own seat credential in session storage and renders a seat-specific snapshot.

```mermaid
flowchart LR
  F[Finder browser] -->|POST /mansion: create, share, hint| M[Room and round in mansion.ts]
  S[Solver browser] -->|POST /mansion: join, solve, hint| M
  M -->|seat 0 snapshot| F
  M -->|seat 1 snapshot| S
  M -->|WebSocket /events: sync signal| F
  M -->|WebSocket /events: sync signal| S
  P[puzzles.ts: clues and solutions] --> M
  B[bot.ts: proposed action] -->|act, same rule path| M
```

| State or action | Owner and rule |
| --- | --- |
| Room code and seat keys | `mansion.ts` creates and validates them. A browser keeps its own key in session storage for reconnection. |
| Puzzle evidence | `puzzles.ts` generates it. The Finder initially receives the search and story; the Solver receives the lock, instruction and allowed keys. `view` omits evidence until the Finder's valid `share` action sets `shared`. |
| Solutions | They remain in the server's puzzle objects. `view` never includes a solution. The Solver submits a four-character answer to `act`, which compares it with the server solution. |
| Time and score | The server clock, deadline, step, mistake count and hint count determine the outcome. A wrong valid answer costs ten seconds; a first hint costs fifteen. |
| Partner updates | The authenticated `/events` WebSocket sends a `sync` signal. The browser then requests a fresh `/mansion` snapshot; the event itself does not carry clues or solutions. |
| Bot turn | `bot.ts` reads the basement seat's shared evidence and proposes an input. `tick` passes that input through `act`, so role, step and timing rules still apply. |

The Finder and Solver swap after each solved lock because `view` derives the Finder from the current step. `act` rejects stale steps and unavailable actions; the HTTP handler also validates the seat key, round ID and sequence number before advancing. A replay creates a new round ID and clues. Rooms are memory-only and can expire or disappear after a restart; the browser then uses the recovery flow described in the README.
