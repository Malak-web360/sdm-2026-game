# Final submission checklist

Submit by **31 December 2026**. The instructor grades the automatic report and also plays the game with two people; a passing automatic score does not replace the game review.

- [ ] Confirm the [repository](https://github.com/Malak-web360/sdm-2026-game) is public and the latest changes are merged to `main`.
- [ ] Open the [deployed game](https://sdm-2026-game.onrender.com/) in two independent browsers. Join one room, share and solve a clue, then confirm a result and replay. Allow the free Render service to wake before treating a slow first response as a failure.
- [ ] Confirm [GET /health](https://sdm-2026-game.onrender.com/health) returns HTTP 200. If it reports a commit, compare that SHA with current `main`; if it does not, check the active deploy in Render Events.
- [ ] Confirm the latest `main` [CI run](https://github.com/Malak-web360/sdm-2026-game/actions/workflows/ci.yml) is green, including `check` and `security`.
- [ ] With Node 24 and authenticated GitHub CLI, run `node --use-env-proxy scripts/release-check.ts` from the repository root. Read every missing check and rerun after fixing it. Keep the official automatic result for your records.
- [ ] Send one email to **instructor@munde.group** before the deadline containing the repository URL, game URL and **your Neptun ID**. Enter the ID in the email only; do not commit it to the repository.

Submission links:

- Repository: <https://github.com/Malak-web360/sdm-2026-game>
- Game: <https://sdm-2026-game.onrender.com/>
