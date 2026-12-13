# Signal Garden engineering report

This report covers the setup and the proposed changes in PRs #14–20. A PR link describes work under review until it lands on main.

| Part | How it catches or prevents mistakes |
| --- | --- |
| H1 | CLAUDE.md names the Node entry point and the real checks so an agent does not invent a build step. |
| H2 | AGENTS.md links to that file so instructions do not drift between tools. |
| H3 | npm run check runs lint, strict TypeScript and tests so a passing smoke test alone cannot hide a type error. |
| H4 | .github/workflows/ci.yml repeats checks on PRs and main to detect machine-specific assumptions. |
| H5 | Issue #13 tracks requiring PRs and both check and security on main. Verify the live repository settings before relying on enforcement. |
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

## Remaining checks

Confirm branch protection, repeat checks on merged main and test two remote browsers against the deployed URL. The current local integration run used isolated Chromium sessions on one machine.
