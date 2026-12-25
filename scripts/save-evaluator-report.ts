import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { evaluate, gameUrl, repository, waitForLive } from "./release-check.ts";

export function saveReport(
  report: ReturnType<typeof evaluate>,
  directory = join(process.cwd(), "reports"),
  collectedAt = new Date(),
) {
  const file = join(directory, `evaluator-${collectedAt.toISOString().replace(/[:.]/g, "-")}.json`);
  const snapshot = {
    collectedAt: collectedAt.toISOString(),
    repositoryUrl: `https://github.com/${repository}`,
    gameUrl,
    report,
    missingChecks: report.checks.filter((check) => check.got < check.max),
  };
  mkdirSync(directory, { recursive: true });
  writeFileSync(file, `${JSON.stringify(snapshot, null, 2)}\n`, { flag: "wx" });
  return file;
}

if (import.meta.main) {
  try {
    await waitForLive(gameUrl);
    const report = evaluate();
    const file = saveReport(report);
    console.log(`Saved official evaluator report: ${file}`);
    console.log(`Automatic checks: ${report.total}/${report.max}`);
    for (const check of report.checks.filter((item) => item.got < item.max))
      console.log(`${check.id}: ${check.got}/${check.max} — ${check.detail}`);
    if (report.total < report.max) process.exitCode = 1;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
