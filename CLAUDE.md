# SDM 2026 Game

## Repository layout

This cooperative browser game currently serves a starter page. Node.js runs the TypeScript source directly, so the small HTTP server needs no bundler. Use erasable TypeScript syntax and explicit .ts imports.

- src/dev.ts starts the development listener. src/server.ts creates the HTTP server and serves GET /.
- test/server.test.ts checks the response on an ephemeral port.
- package.json defines scripts. Commit package-lock.json with dependency changes.
- tsconfig.json enables strict checking. eslint.config.mjs defines lint rules.
- .github/workflows/ci.yml runs check and security for pull requests and pushes to main.

## Commands

From the repository root use Node.js 24 to match CI.

- `npm ci` installs the locked dependencies.
- `npm run dev` starts watch mode. Open http://localhost:3000/ and look for the SDM 2026 Game heading. Set PORT to change the port. Stop with Ctrl+C.
- `npm test` runs the Node test suite.
- `npm run check` runs ESLint, TypeScript checking and tests in order.
- `npm audit --audit-level=high` checks dependencies and fails on high or critical findings.

## Workflow

1. Start with a labeled issue containing a goal and a Done when checklist. Add it to the SDM 2026 - Game Development Project. Move from Backlog to Ready to development, then In progress when starting. If Project access fails, report the exact transition needed.
2. Branch from updated main using one branch per issue, such as docs/3-agent-workflow. Keep changes scoped to that issue.
3. Use Conventional Commits. Put `Refs #3` on its own body line for issue 3, substituting the actual issue number. Preserve AI Co-Authored-By trailers.
4. Run checks and open one pull request into main. Follow the PR template when available. Describe the change, verification and remaining risks. Include `Closes #3` for issue 3, using the correct number for each PR.
5. Move the issue to QA for human review. Only a human can move QA → Accepted after inspecting the result. Agents must never set Accepted or Done. If changes are requested, address them and return the work to QA.

## Definition of done

Verify each issue criterion and include evidence in the PR. Update affected tests and documentation. Confirm both check and security are green on the latest commit. Only approve or merge after human acceptance and green CI, with explicit authorization. Never push directly to main. After merge, the human or Project automation moves the issue to Done.

## Testing

For HTTP changes, use createAppServer on port 0, close it during test cleanup and assert status, content type and body. For game rules, test action effects, scoring and both win and loss outcomes with deterministic inputs. Reproduce a bug with a failing test before fixing it.

CI runs npm audit and Gitleaks. Fix vulnerable dependencies and rerun checks. If a secret is exposed, notify the owner for immediate revocation or rotation and remove it without pasting it into logs or issues. Document evidence for any false positive and request human review. Never silence the scanner, weaken thresholds or bypass a failing check.
