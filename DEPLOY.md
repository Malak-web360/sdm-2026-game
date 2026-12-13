# Single-instance deployment

Deploy a reviewed main commit after the game and health endpoint have landed. The Docker build installs ws from the lockfile. Forward WebSocket upgrades for /events. HTTP polling keeps the clock and room in sync if upgrades fail. Keep one instance because each room is held in memory.

1. Build with `docker build -t blackthorn .`. Run with `docker run --rm -p 127.0.0.1:3000:3000 blackthorn`.
2. Run `curl -fsS http://localhost:3000/health` and expect HTTP 200 with {"ok":true}. Open the homepage and join a room in a second browser.
3. On a Docker web host, connect this repository, select main and the root Dockerfile. Configure the health path /health and route HTTPS to the supplied PORT (default 3000). Enable a single always-on instance. No persistent disk or application secrets are needed.
4. Repeat the checks against the public URL and verify a full round. Record that URL for submission. If checks fail, restore the previous healthy image. A restart ends active rounds.
