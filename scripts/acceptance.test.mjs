import test from "node:test";
import assert from "node:assert/strict";
import { verify } from "./acceptance.mjs";

const sha = "a".repeat(40);
function fixture() {
  const project = { id: "PVT_kwHOFdX9Ys4BvJhM" };
  const event = {
    project,
    actor: { login: "Malak-web360" },
    previousStatus: "QA",
    status: "Accepted",
    createdAt: "2026-01-02T00:00:00Z",
  };
  const issue = {
    number: 1,
    state: "OPEN",
    repository: { nameWithOwner: "Malak-web360/sdm-2026-game" },
    projectItems: {
      nodes: [{ project, fieldValueByName: { name: "Accepted" } }],
    },
    timelineItems: { nodes: [event] },
  };
  const pr = {
    state: "OPEN",
    isDraft: false,
    baseRefName: "main",
    headRefName: "ci/1-example",
    headRefOid: sha,
    createdAt: "2026-01-01T00:00:00Z",
    body: "Closes #1",
    closingIssuesReferences: { nodes: [issue] },
  };
  return { pr, issue, event };
}
test("owner acceptance on reviewed head", () => verify(fixture().pr, sha));
for (const [name, change] of Object.entries({
  "different head": ({ pr }) => (pr.headRefOid = "b".repeat(40)),
  draft: ({ pr }) => (pr.isDraft = true),
  "missing link": ({ pr }) => (pr.closingIssuesReferences.nodes = []),
  "multiple links": ({ pr, issue }) =>
    pr.closingIssuesReferences.nodes.push(issue),
  "wrong branch": ({ pr }) => (pr.headRefName = "ci/11-example"),
  "unreadable Project": ({ issue }) => (issue.projectItems.nodes = []),
  "still in QA": ({ issue }) =>
    (issue.projectItems.nodes[0].fieldValueByName.name = "QA"),
  "hidden history": ({ issue }) => (issue.timelineItems.nodes = []),
  automation: ({ event }) => (event.actor.login = "bot"),
  "skipped QA": ({ event }) => (event.previousStatus = "Backlog"),
  "old acceptance": ({ event }) => (event.createdAt = "2025-01-01T00:00:00Z"),
  revoked: ({ issue, event }) =>
    issue.timelineItems.nodes.push({ ...event, status: "QA" }),
})) {
  test("reject " + name, () => {
    const data = fixture();
    change(data);
    assert.throws(() => verify(data.pr, sha));
  });
}
