import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const gameUrl = "https://sdm-2026-game.onrender.com/";
export const repository = "Malak-web360/sdm-2026-game";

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

export async function deploymentStatus(url: string, mainCommit: string) {
  const response = await fetch(new URL("/health", url), {
    signal: AbortSignal.timeout(8000),
  });
  if (response.status !== 200) throw new Error(`/health returned HTTP ${response.status}`);
  const data = (await response.json()) as { commit?: unknown };
  const commit = typeof data.commit === "string" && /^[a-f0-9]{40}$/i.test(data.commit)
    ? data.commit.toLowerCase()
    : undefined;
  if (!commit) return { message: "Deployment commit: unknown (/health has no valid commit).", lagging: false };
  if (commit === mainCommit.toLowerCase())
    return { message: `Deployment commit matches main: ${commit}`, lagging: false };
  return { message: `Deployment is behind main: live ${commit}, main ${mainCommit}`, lagging: true };
}

export function evaluate({
  fetchSource = () => execFileSync(
    "gh",
    ["api", "repos/ferenc-munde/sdm2026-unique-assignments/contents/evaluate.mjs", "-H", "Accept: application/vnd.github.raw+json"],
    { encoding: "utf8" },
  ),
  temporaryRoot = tmpdir(),
  runEvaluator = (command: string, args: string[], options: { encoding: "utf8"; maxBuffer: number; timeout: number }) =>
    execFileSync(command, args, options),
} = {}) {
  const directory = mkdtempSync(join(temporaryRoot, "sdm-evaluate-"));
  try {
    let source: string;
    try {
      source = fetchSource();
    } catch (error) {
      const cause = error instanceof Error ? error.message.split("\n")[0] : String(error);
      throw new Error(`Could not download the official evaluator: ${cause}`, { cause: error });
    }
    const file = join(directory, "evaluate.mjs");
    writeFileSync(file, source);
    let output: string;
    try {
      output = runEvaluator(
        process.execPath,
        ["--use-env-proxy", file, "--repo", repository, "--url", gameUrl, "--json"],
        { encoding: "utf8", maxBuffer: 8 * 1024 * 1024, timeout: 120_000 },
      );
    } catch (error) {
      if (error instanceof Error && "code" in error && error.code === "ETIMEDOUT")
        throw new Error("Official evaluator exceeded 120 seconds and was stopped.", { cause: error });
      throw error;
    }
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
    const mainCommit = execFileSync(
      "gh",
      ["api", `repos/${repository}/commits/main`, "--jq", ".sha"],
      { encoding: "utf8" },
    ).trim();
    const deployment = await deploymentStatus(gameUrl, mainCommit);
    console.log(deployment.message);
    if (deployment.lagging) process.exitCode = 1;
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
