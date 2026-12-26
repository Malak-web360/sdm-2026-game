import { test } from "node:test";
import assert from "node:assert/strict";
import { advance, checksPassed } from "../scripts/board.mjs";

const workflows = {
  check: "CI",
  security: "CI",
  container: "Container smoke test",
  commits: "Conventional Commits and issue references",
  intake: "Development issue validation",
  gameplay: "Two-player browser test",
};
const complete = Object.entries(workflows).map(([name, workflowName]) => ({
  name,
  workflowName,
  status: "COMPLETED",
  conclusion: "SUCCESS",
}));

test("board accepts duplicate successful checks but rejects any failed duplicate", () => {
  assert.equal(checksPassed([...complete, complete[4]]), true);
  assert.equal(checksPassed([...complete, { ...complete[4], conclusion: "FAILURE" }]), false);
  assert.equal(checksPassed(complete.slice(1)), false);
  assert.equal(checksPassed([...complete.slice(0, 4), { ...complete[4], workflowName: "Other" }, complete[5]]), false);
});

test("board ignores a main push before touching project data", () => {
  const api = new Proxy({}, { get: () => { throw Error("unexpected API access"); } });
  assert.equal(advance({ workflow_run: {
    event: "push",
    conclusion: "success",
    head_repository: { full_name: "Malak-web360/sdm-2026-game" },
  } }, api), undefined);
});

test("board ignores successful issue validation before touching project data", () => {
  const api = new Proxy({}, { get: () => { throw Error("unexpected API access"); } });
  assert.equal(advance({ workflow_run: {
    event: "issues",
    conclusion: "success",
    head_repository: { full_name: "Malak-web360/sdm-2026-game" },
    pull_requests: [],
  } }, api), undefined);
});

test("board moves a reviewed PR with six green checks from In progress to QA", () => {
  const sha = "a".repeat(40);
  const pr = {
    number: 164,
    state: "OPEN",
    isDraft: false,
    isCrossRepository: false,
    baseRefName: "main",
    headRefName: "fix/164-neutral-board-runs",
    headRefOid: sha,
    statusCheckRollup: complete,
    body: "Closes #164\n\n## Verification\n1. Simulated issue event left the board untouched.\n2. Simulated PR event moved the issue to QA.",
  };
  const issue = {
    state: "open",
    labels: [{ name: "team:devops" }],
    body: "## Goal\nKeep board events accurate.\n\n## Done when\n- [ ] Issue events leave the board untouched.\n- [ ] Green PR events move the issue to QA.",
  };
  const api = {
    pr: (number) => { assert.equal(number, 164); return pr; },
    issue: (number) => { assert.equal(number, "164"); return issue; },
    item: (number, pull, head) => {
      assert.deepEqual([number, pull, head], ["164", 164, sha]);
      return { id: "item", fieldValueByName: { optionId: "47fc9ee4" } };
    },
    move: (id, option) => {
      assert.deepEqual([id, option], ["item", "31c9dfa2"]);
      return true;
    },
  };
  assert.equal(advance({ workflow_run: {
    event: "pull_request",
    conclusion: "success",
    head_repository: { full_name: "Malak-web360/sdm-2026-game" },
    head_sha: sha,
    pull_requests: [{ number: 164 }],
  } }, api), true);
});
