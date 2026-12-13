import { test } from "node:test";
import assert from "node:assert/strict";
import { botInput } from "../src/bot.ts";
import { round, choose } from "../src/garden.ts";

test("the bot waits, submits once and needs a human match", () => {
  const r = round(0);
  assert.equal(botInput(0, false, r.nextBot, 2499), undefined);
  const input = botInput(r.targets[1], false, r.nextBot, 2500);
  assert.ok(input !== undefined);
  choose(r, 1, input, r.step, 2500);
  assert.equal(r.score, 0);
  assert.equal(botInput(input, r.ready[1], r.nextBot, 2600), undefined);
  choose(r, 0, r.targets[0], r.step, 3000);
  assert.equal(r.score, 1);
  assert.equal(r.nextBot, 5500);
});
