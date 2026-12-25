# Render rollback runbook

Use this when a new deploy breaks the public game at <https://sdm-2026-game.onrender.com/>. Rooms live in server memory, so a deploy or rollback ends active rounds. Tell players to create a new room afterward.

## Identify the failing deploy

1. Open the **sdm-2026-game** service in Render and inspect its **Events** deploy history. Record the current deploy's Git commit, time and failure symptoms. If the service is asleep, allow time for it to wake before judging a timeout.
2. Check both the [public page](https://sdm-2026-game.onrender.com/) and [/health](https://sdm-2026-game.onrender.com/health). A healthy `/health` response alone does not prove that the game works. When `/health` contains a `commit`, compare it with the commit shown in Render Events and current `main`. If it has no commit, use the Render deploy record to identify the live revision.
3. Find the most recent **successful** deploy before the failure. Confirm its commit had green GitHub CI and record that full SHA as the rollback target. Do not select an unverified commit merely because it is older.

## Restore the last healthy version

1. In the Render service dashboard, use **Manual Deploy → Deploy a specific commit** and choose the recorded healthy SHA. Confirm the new deploy succeeds in **Events**. If that action is unavailable, create a revert PR for the failing change and follow the repository's normal review, acceptance and merge process before deploying it.
2. The rollback is a temporary recovery: a later deploy from `main` can replace it. Fix the regression through a new issue and PR before resuming normal releases.

## Verify after rollback

1. Wait for the public page and `/health` to return HTTP 200. Check the `commit` in `/health` matches the rollback SHA when Render supplies it; otherwise confirm the active commit in Render Events.
2. Open two independent browser sessions. Create a room in one, join with its code in the other, start a round, share a clue in each role, solve a lock and confirm both seats update. Replay to confirm a fresh round starts. If either seat fails, keep the incident open and investigate the deploy.
