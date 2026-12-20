import { test } from "node:test";
import assert from "node:assert/strict";
import { mysteries } from "../src/puzzles.ts";
import { act, round, tick, view } from "../src/mansion.ts";

function seeded(seed: number) {
  return (limit: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 2 ** 32) * limit);
  };
}

test("seeded puzzles cover both variants independently and keep answers private", () => {
  const combinations = new Set<string>();
  for (let seed = 0; seed < 32; seed++) {
    const puzzles = mysteries(seeded(seed * 1000));
    assert.deepEqual(puzzles, mysteries(seeded(seed * 1000)));
    combinations.add([puzzles[0].evidence.includes("West"), puzzles[2].evidence.includes("+")].join());
    const game = round(0, puzzles);
    for (const step of [0, 2]) {
      game.step = step;
      const puzzle = puzzles[step];
      assert.equal(view(game, 0).instruction, undefined);
      assert.equal(view(game, 1).story, undefined);
      assert.equal(view(game, 1).evidence, undefined);
      tick(game, 5000 + step * 10000);
      assert.equal(game.step, step);
      assert.equal(act(game, 1, step, "solve", puzzle.solution, 6000 + step * 10000), false);
      assert.ok(act(game, 0, step, "share", puzzle.source, 7000 + step * 10000));
      for (const seat of [0, 1]) {
        const publicView = view(game, seat);
        assert.equal(publicView.evidence, puzzle.evidence);
        assert.ok(!("solution" in publicView));
        assert.ok(!JSON.stringify(publicView).includes(puzzle.solution));
      }
      tick(game, 10000 + step * 10000);
      assert.equal(game.step, step + 1);
      assert.equal(game.misses, 0);
    }
  }
  assert.equal(combinations.size, 4);
});
