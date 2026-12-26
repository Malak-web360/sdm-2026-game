import { test } from "node:test";
import assert from "node:assert/strict";
import { verify } from "../scripts/acceptance.mjs";

const sha = "a".repeat(40);
const project = { id: "PVT_kwHOFdX9Ys4BvJhM" };
const pr = {
  state: "OPEN",
  isDraft: false,
  baseRefName: "main",
  headRefName: "test/146-stale-acceptance",
  headRefOid: sha,
  createdAt: "2026-12-25T10:00:00Z",
  body: "Closes #146",
  closingIssuesReferences: {
    nodes: [{
      number: 146,
      state: "OPEN",
      repository: { nameWithOwner: "Malak-web360/sdm-2026-game" },
      projectItems: { nodes: [{ project, fieldValueByName: { name: "Accepted" } }] },
      timelineItems: { nodes: [{
        project,
        actor: { login: "Malak-web360" },
        previousStatus: "QA",
        status: "Accepted",
        createdAt: "2026-12-25T10:05:00Z",
      }] },
    }],
  },
};

test("human acceptance rejects a stale reviewed head", () => {
  assert.throws(() => verify(pr, "b".repeat(40)), /reviewed SHA/);
});

test("human acceptance accepts the current head after the owner QA transition", () => {
  assert.doesNotThrow(() => verify(pr, sha));
});
