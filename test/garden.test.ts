import { test } from "node:test";
import assert from "node:assert/strict";
import { choose, round, status } from "../src/garden.ts";

test("both seats must match each bloom and a win persists", () => {
  const r = round(0);
  for (let i = 0; i < 12; i++) {
    choose(r, 0, r.targets[0], i, 100);
    choose(r, 0, r.targets[0], i, 110);
    assert.equal(r.score, i);
    choose(r, 1, r.targets[1], i, 120);
    assert.equal(r.score, i + 1);
  }
  assert.equal(status(r, 200000), "won");
});
test("a mistake resets both seats and costs time, stale moves cannot score", () => {
  const r = round(0);
  choose(r, 0, r.targets[0], 0, 1);
  choose(r, 1, (r.targets[1] + 1) % 4, 0, 2);
  choose(r, 0, r.targets[0], 0, 3);
  assert.deepEqual(r.ready, [false, false]);
  assert.equal(r.deadline, 115000);
  choose(r, 0, r.targets[0], 1, 115000);
  assert.equal(r.ready[0], false);
  assert.equal(status(r, 115000), "lost");
});
