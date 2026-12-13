import { test } from "node:test";
import assert from "node:assert/strict";
import { act, round, status, view } from "../src/mansion.ts";
test("only the correct roles can share and solve, once per lock", () => {
  const r = round(0);
  for (const [i, p] of r.puzzles.entries()) {
    const finder = i % 2,
      solver = 1 - finder;
    assert.equal(view(r, solver).evidence, undefined);
    assert.equal("solution" in view(r, solver), false);
    act(r, solver, i, "share", p.source, 0);
    act(r, solver, i, "solve", p.solution, 0);
    assert.equal(r.step, i);
    act(r, finder, i, "share", p.source, 1);
    assert.equal(view(r, solver).evidence, p.evidence);
    act(r, finder, i, "solve", p.solution, 2);
    assert.equal(r.step, i);
    act(r, solver, i, "solve", p.solution, 3);
    act(r, solver, i, "solve", p.solution, 4);
    assert.equal(r.step, i + 1);
  }
  assert.equal(status(r, 999999), "won");
});
test("hint costs once and mistakes can exhaust the clock", () => {
  const r = round(0);
  assert.equal(r.deadline, 600000);
  act(r, 0, 0, "share", "Journal", 0);
  for (const seat of [0, 1]) act(r, seat, 0, "hint", "", 1);
  assert.equal(r.deadline, 585000);
  act(r, 1, 0, "solve", "0000", 580000);
  assert.equal(status(r, 580000), "lost");
  act(r, 1, 0, "solve", r.puzzles[0].solution, 580001);
  assert.equal(r.step, 0);
  assert.equal(status(round(0), 600000), "lost");
});
