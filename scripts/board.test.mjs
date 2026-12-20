import test from "node:test";
import assert from "node:assert/strict";
import { advance } from "./board.mjs";

function fixture() {
  const issue = {
    state: "open",
    labels: [{ name: "team:devops" }, { name: "planning:approved" }],
    body: "## Goal\nReduce manual edits\n## Done when\n- [ ] Moves once",
  };
  const run = {
    event: "pull_request",
    conclusion: "success",
    head_sha: "current",
    head_repository: { full_name: "Malak-web360/sdm-2026-game" },
    pull_requests: [{ number: 58 }],
  };
  const workflows = [
    "CI",
    "CI",
    "Container smoke test",
    "Conventional Commits and issue references",
    "Development issue validation",
    "Two-player browser test",
  ];
  const pr = {
    number: 58,
    headRefName: "ci/57-board",
    headRefOid: "current",
    state: "OPEN",
    baseRefName: "main",
    body: "Closes #57\n## Verification\n1. Observed one update",
    statusCheckRollup: [
      "check",
      "security",
      "container",
      "commits",
      "intake",
      "gameplay",
    ].map((name, i) => ({
      name,
      workflowName: workflows[i],
      status: "COMPLETED",
      conclusion: "SUCCESS",
    })),
  };
  const item = { id: "item", fieldValueByName: { optionId: "47fc9ee4" } };
  const writes = [];
  const api = {
    pr: () => pr,
    issue: () => issue,
    item: () => item,
    move: (...args) => writes.push(args),
  };
  return {
    pr,
    issue,
    item,
    writes,
    go: (transition) =>
      advance(
        transition
          ? { inputs: { issue: "57", transition } }
          : { workflow_run: run },
        api,
      ),
  };
}

test("green current PR advances to QA", () => {
  const f = fixture();
  f.go();
  assert.deepEqual(f.writes, [["item", "31c9dfa2"]]);
});
test("unsafe QA requests never write", () => {
  for (const change of [
    (f) => f.pr.statusCheckRollup.pop(),
    (f) => (f.pr.statusCheckRollup[1].conclusion = "FAILURE"),
    (f) => (f.pr.headRefOid = "old"),
    (f) => (f.pr.isDraft = true),
    (f) => (f.pr.isCrossRepository = true),
    (f) => (f.pr.baseRefName = "other"),
    (f) => (f.pr.body += "\nCloses #58"),
    (f) => (f.issue.state = "closed"),
    (f) => (f.item.isArchived = true),
    (f) => (f.item.fieldValueByName.optionId = "30c8bff0"),
    (f) => (f.item.fieldValueByName.optionId = "98236657"),
  ]) {
    const f = fixture();
    change(f);
    f.go();
    assert.deepEqual(f.writes, []);
  }
});
test("planning requires approval, intake and ordered requests", () => {
  const f = fixture();
  f.item.fieldValueByName.optionId = "f75ad846";
  f.go("start");
  f.go("ready");
  f.item.fieldValueByName.optionId = "745d755a";
  f.go("ready");
  f.go("start");
  assert.deepEqual(f.writes, [
    ["item", "745d755a"],
    ["item", "47fc9ee4"],
  ]);
  const blocked = fixture();
  blocked.item.fieldValueByName.optionId = "f75ad846";
  blocked.issue.labels.pop();
  blocked.go("ready");
  blocked.issue.body = "";
  assert.throws(() => blocked.go("ready"));
  assert.deepEqual(blocked.writes, []);
});
