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
