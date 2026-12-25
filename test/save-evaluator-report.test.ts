import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { saveReport } from "../scripts/save-evaluator-report.ts";

test("dated evaluator report records links and incomplete checks", (t) => {
  const directory = mkdtempSync(join(tmpdir(), "sdm-report-test-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const report = {
    total: 99,
    max: 100,
    checks: [
      { id: "W6", got: 5, max: 6, detail: "only two statuses in use" },
      { id: "G1", got: 7, max: 7, detail: "online" },
    ],
  };
  const file = saveReport(report, directory, new Date("2026-12-25T05:30:00.000Z"));
  assert.equal(file, join(directory, "evaluator-2026-12-25T05-30-00-000Z.json"));
  const saved = JSON.parse(readFileSync(file, "utf8"));
  assert.equal(saved.collectedAt, "2026-12-25T05:30:00.000Z");
  assert.equal(saved.repositoryUrl, "https://github.com/Malak-web360/sdm-2026-game");
  assert.equal(saved.gameUrl, "https://sdm-2026-game.onrender.com/");
  assert.deepEqual(saved.report, report);
  assert.deepEqual(saved.missingChecks, [report.checks[0]]);
});
