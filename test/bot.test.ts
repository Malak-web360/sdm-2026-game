import { test } from "node:test";
import assert from "node:assert/strict";
import { act, round, status, tick } from "../src/mansion.ts";
test("the basement bot needs human evidence and can finish a round", () => {
  for (let trial = 0; trial < 20; trial++) {
    const r = round(0);
    tick(r, 5000);
    assert.equal(r.step, 0);
    for (let i = 0; i < 4; i += 2) {
      const t = 10000 + i * 10000;
      act(r, 0, i, "share", r.puzzles[i].source, t);
      tick(r, t + 2499);
      assert.equal(r.step, i);
      tick(r, t + 2500);
      assert.equal(r.step, i + 1);
      tick(r, t + 5000);
      assert.ok(r.shared);
      act(r, 0, i + 1, "solve", r.puzzles[i + 1].solution, t + 6000);
    }
    assert.equal(status(r, 60000), "won");
  }
});
