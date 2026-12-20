# The Last 10 Minutes engineering report

[The escape room change](https://github.com/Malak-web360/sdm-2026-game/pull/26) replaced Signal Garden. The historical probes below describe the server at the time of each experiment.

| Part | How it catches or prevents mistakes |
| --- | --- |
| H1 | CLAUDE.md names the Node entry point and the real checks so an agent does not invent a build step. |
| H2 | AGENTS.md links to that file so instructions do not drift between tools. |
| H3 | npm run check runs lint, strict TypeScript and tests so a passing smoke test alone cannot hide a type error. |
| H4 | .github/workflows/ci.yml repeats checks on PRs and main to detect machine-specific assumptions. |
| H5 | The [main ruleset](https://github.com/Malak-web360/sdm-2026-game/settings/rules/29438890) requires pull requests and the GitHub Actions jobs `check` and `security`. See [Verification](#verification). |
| H6 | The issue and PR templates ask for observable outcomes and closing references so reviewers can trace changes. |
| H7 | The start-issue and review-change skills check for duplicate branches and missing verification evidence. |
| H8 | The commits workflow validates conventional subjects and a standalone Refs line matching the branch. This catches accidental references to a different issue. |
| H9 | Independent HTTP probes distinguish actual changes from a claim that the task is complete. |
| H10 | This report separates local observations from GitHub results to avoid treating an unmerged feature as deployed. |
| H11 | npm audit checks the lockfile and Gitleaks scans history. Resolve findings before release and rotate exposed credentials. |

## Agent evals

Codex implemented each task separately against the a40b9a4 server in temporary copies. These were self-tests by the implementation agent. For reproduction, copy the evals directory from PR #17 onto that baseline, give the agent one task.md at a time and run node evals/NAME/check.mjs after each attempt. Start fresh for each task. The unchanged server failed each probe as expected.

| Task | Baseline | After change |
| --- | --- | --- |
| health | Failed with 404 | Passed with JSON and HTTP 200 from PR #18 |
| headers | Failed with missing header | Passed with nosniff on the entry page and a missing route in a scratch copy |
| missing | Failed with plain text | Passed with a consistent JSON error for two unknown paths in a scratch copy |

## Failures and changes

1. [Evaluation CI failure](https://github.com/Malak-web360/sdm-2026-game/actions/runs/49173927646) caught an undeclared fetch binding in the JavaScript helper. The probes had worked in Node. Using globalThis.fetch made the runtime dependency explicit without disabling lint. Repeated all three probes and verified the [green rerun](https://github.com/Malak-web360/sdm-2026-game/actions/runs/49174251367).
2. [Container packaging PR](https://github.com/Malak-web360/sdm-2026-game/pull/20) records a local startup failure on dfae18c. Docker preserved restrictive source permissions and the non-root process could not read package.json. Set read permissions at build time and added a smoke workflow that checks the runtime UID and homepage. The combined local image returned HTTP 200 for both / and /health.

## Reproducing the game checks at 04e919c

Use Node 24 and run npm ci, then npm run check.
The lint and type checks catch different problems from the gameplay tests.
For a focused run use node --test test/mansion.test.ts test/bot.test.ts.

| Risk | How to check it | Expected outcome |
| --- | --- | --- |
| A player sees the answer | Inspect the solver view before sharing | Neither the solution nor private evidence appears |
| Players bypass teamwork | Try sharing as the solver | The puzzle stays locked |
| A retry advances twice | Repeat a solve with the previous step | The second request has no effect |
| Hints drain time twice | Reveal the same hint twice | Only the first reveal costs time |
| A player runs out of time | Exhaust the deadline with mistakes | The round ends in a loss |
| A win becomes a loss | Check a completed round after the deadline | The win persists |

## Browser acceptance

1. Run npm run dev and open separate browser profiles so each player has a distinct session.
2. Create a room and join from the other profile. Verify the host can start.
3. Inspect the marked objects and share the first clue. Check the partner receives it.
4. Solve the lock. Confirm the finder and solver swap duties.
5. Finish the round and replay. Check both players see a fresh timer and cleared evidence.
6. In a new room choose the bot. Allow time for it to respond before entering another action.

## Limits of this evidence

A green health probe shows the HTTP server is listening. It cannot prove a partner receives a clue.
Two local browser sessions exercise separate seats but share a network. Repeat the browser checks across two devices after deployment.
Rooms live in memory. A restart during a round loses progress even if the health check recovers.
## Verification

GitHub enforces **Main PR and CI protection** on the default branch, currently `main`. The file `.github/main-rules.json` is an earlier example. Editing it does not change GitHub settings.

Run these read-only commands with GitHub CLI to check the current policy without attempting a destructive push.

```sh
repo=Malak-web360/sdm-2026-game
gh api repos/$repo --jq .default_branch
gh api repos/$repo/rulesets/29438890 --jq '{enforcement,conditions,bypass_actors,current_user_can_bypass}'
gh api repos/$repo/rules/branches/main
gh api repos/$repo/commits/main/check-runs --jq '.check_runs[] | [.name,.app.id,.conclusion]'
```

The [effective rules for main](https://api.github.com/repos/Malak-web360/sdm-2026-game/rules/branches/main) confirmed all four protections during review of [PR #36](https://github.com/Malak-web360/sdm-2026-game/pull/36). Ruleset 29438890 was active with no bypass actors. GitHub returned `never` for the agent integration’s bypass permission.

| GitHub rule | Effect on `main` |
| --- | --- |
| `pull_request` | Changes must go through a pull request. |
| `required_status_checks` | Both `check` and `security` from GitHub Actions (app ID 15368) must pass before merge. |
| `deletion` | GitHub blocks deletion of the branch. |
| `non_fast_forward` | GitHub blocks force pushes. |

The [CI workflow](.github/workflows/ci.yml) runs lint, type checking and tests in `check`, and dependency and secret scans in `security`.

Resolve review conversations before merging. The solo owner can review and merge their own PR after checks pass because the required approval count is zero. GitHub does not count self-approval. Only the human reviewer moves an issue from QA to Accepted after reviewing the result. The ruleset does not enforce that Project status.

## Human acceptance gate

Agents stop at QA with evidence and green CI. Only Malak reviews, moves QA → Accepted and manually merges. No auto-merge. The owner must review the exact current commit again after any changes.

### Activation after the workflow lands on main

1. Create the human-review Actions environment restricted to main. Configure PROJECT_READ_TOKEN as an environment secret with read access to repository metadata, issues, pull requests and the owner's Project. Keep it separate from agent credentials. Never expose it to PR code.
2. On the next personally reviewed PR, follow the verification steps below. Once GitHub has seen the status, add human-acceptance from GitHub Actions to the active main ruleset alongside check and security. Confirm the three contexts in live settings. Until then this is a voluntary gate. This PR cannot activate its own workflow.
3. If verification fails, inspect the run and restore access or correct the evidence. Do not bypass the gate or manufacture historical transitions.

### Owner verification

Review the diff, evidence and green checks. Move the linked issue from QA to Accepted yourself. Copy the full head SHA from `gh pr view NUMBER --json headRefOid --jq .headRefOid`. In Actions → Verify human acceptance → Run workflow, select main and supply the PR number and reviewed SHA. The workflow runs trusted main code, sets a pending status on that commit and publishes success only after verifying the linked issue and latest Project transition. Missing permissions or insufficient visible history fail closed. For a read-only diagnostic use Node 24 and `node scripts/acceptance.mjs NUMBER SHA` with gh authenticated.

Check the issue and SHA again immediately before manually merging. A new commit needs a new verification. Changes to Project status or PR text do not automatically invalidate an existing success on the same SHA. If review is withdrawn, return the issue to QA and rerun verification immediately before another review. The event proves account identity only. Protect owner credentials and never delegate acceptance to an agent using the same login.

## Optional Project transitions

After review and merge, restrict the project-board Actions environment to the main branch only. Store BOARD_TOKEN there only. Use a separate automation account with write access only to this Project and a short-lived classic token with project scope for this public repository. This scope covers all projects the account can edit. Never use the owner's review credential. Set the repository Actions variable BOARD_ENABLED to true last. Keep the environment restricted and review changes to trusted main workflows and scripts before merging.

Create the planning:approved label once. Apply it only to tasks explicitly approved by Malak, including approved batches. It records planning, not human acceptance. Repository writers can apply it. After auto-add, dispatch from main with the issue number, wait for Ready, then dispatch start when work begins.

```sh
gh workflow run board.yml --ref main -f issue=N -f transition=ready
gh workflow run board.yml --ref main -f issue=N -f transition=start
```

Successful PR workflow completions recheck the current head and six jobs before moving a single linked In progress issue to QA. Keep the job list in sync with CI. The workflow never checks out PR code. Board reads and writes are separate, so avoid concurrent manual edits. Check the actual board after each request. Missing run associations, drafts, delayed checks or disabled automation may require manual transitions in the same order after verification. Disable BOARD_ENABLED and revoke the token to retire automation. Existing human review and merge steps remain mandatory.
