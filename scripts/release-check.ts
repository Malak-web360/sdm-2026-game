import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const gameUrl = "https://sdm-2026-game.onrender.com/";
const repository = "Malak-web360/sdm-2026-game";

export async function waitForLive(
  url: string,
  { timeoutMs = 90000, retryMs = 2000, requestMs = 8000 } = {},
) {
  const deadline = Date.now() + timeoutMs;
  const page = new URL(url).toString();
  const health = new URL("/health", page).toString();
  let last: string;
  do {
    try {
      const responses = await Promise.all(
        [page, health].map((target) =>
          fetch(target, { signal: AbortSignal.timeout(requestMs) }),
        ),
      );
      if (responses.every((response) => response.status === 200)) return;
      last = `page HTTP ${responses[0].status}, /health HTTP ${responses[1].status}`;
    } catch (error) {
      last = error instanceof Error ? error.message : String(error);
    }
    const remaining = deadline - Date.now();
    if (remaining > 0) await new Promise((resolve) => setTimeout(resolve, Math.min(retryMs, remaining)));
  } while (Date.now() < deadline);
  throw new Error(`The public game did not become ready within ${timeoutMs} ms: ${last}`);
}

function evaluate() {
  const directory = mkdtempSync(join(tmpdir(), "sdm-evaluate-"));
  try {
    const source = execFileSync(
      "gh",
      ["api", "repos/ferenc-munde/sdm2026-unique-assignments/contents/evaluate.mjs", "-H", "Accept: application/vnd.github.raw+json"],
      { encoding: "utf8" },
    );
    const file = join(directory, "evaluate.mjs");
    writeFileSync(file, source);
    const output = execFileSync(
      process.execPath,
      ["--use-env-proxy", file, "--repo", repository, "--url", gameUrl, "--json"],
      { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 },
    );
    return JSON.parse(output)[0].report as {
      total: number;
      max: number;
      checks: { id: string; got: number; max: number; detail: string }[];
    };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  try {
    await waitForLive(gameUrl);
    console.log("Public page and /health returned HTTP 200.");
    const report = evaluate();
    console.log(`Automatic checks: ${report.total}/${report.max}`);
    for (const check of report.checks.filter((item) => item.got < item.max))
      console.log(`${check.id}: ${check.got}/${check.max} — ${check.detail}`);
    if (report.total < report.max) process.exitCode = 1;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
