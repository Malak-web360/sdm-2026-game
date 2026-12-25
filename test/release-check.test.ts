import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deploymentStatus, evaluate, waitForLive } from "../scripts/release-check.ts";

test("release check reports evaluator download failures and removes temporary files", (t) => {
  const temporaryRoot = mkdtempSync(join(tmpdir(), "sdm-download-test-"));
  t.after(() => rmSync(temporaryRoot, { recursive: true, force: true }));
  assert.throws(
    () => evaluate({
      fetchSource: () => { throw new Error("GitHub is unavailable\n    at download"); },
      temporaryRoot,
    }),
    (error: unknown) => error instanceof Error &&
      error.message === "Could not download the official evaluator: GitHub is unavailable",
  );
  assert.deepEqual(readdirSync(temporaryRoot), []);
});

test("release check stops a timed-out evaluator and removes its downloaded file", (t) => {
  const temporaryRoot = mkdtempSync(join(tmpdir(), "sdm-timeout-test-"));
  t.after(() => rmSync(temporaryRoot, { recursive: true, force: true }));
  let configuredTimeout = 0;
  assert.throws(
    () => evaluate({
      fetchSource: () => "evaluator source",
      temporaryRoot,
      runEvaluator: (_command, _args, options) => {
        configuredTimeout = options.timeout;
        throw Object.assign(new Error("subprocess timed out"), { code: "ETIMEDOUT" });
      },
    }),
    /Official evaluator exceeded 120 seconds and was stopped/,
  );
  assert.equal(configuredTimeout, 120_000);
  assert.deepEqual(readdirSync(temporaryRoot), []);
});

test("release check waits for a delayed public page and health endpoint", async (t) => {
  let attempts = 0;
  const server = createServer((request, response) => {
    if (request.url === "/") attempts++;
    response.writeHead(attempts < 3 ? 503 : 200).end();
  }).listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  await waitForLive(`http://127.0.0.1:${address.port}/`, {
    timeoutMs: 1000,
    retryMs: 5,
  });
  assert.ok(attempts >= 3);
});

test("release check fails within the startup window for an unhealthy service", async (t) => {
  const server = createServer((_request, response) => {
    response.writeHead(503).end();
  }).listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  await assert.rejects(
    waitForLive(`http://127.0.0.1:${address.port}/`, {
      timeoutMs: 60,
      retryMs: 5,
    }),
    /did not become ready.*HTTP 503/,
  );
});

for (const [initialPage, initialHealth] of [[200, 503], [503, 200]] as const) {
  test(`release check waits when page is ${initialPage} and health is ${initialHealth}`, async (t) => {
    let pageStatus: number = initialPage;
    let healthStatus: number = initialHealth;
    const server = createServer((request, response) => {
      response.writeHead(request.url === "/health" ? healthStatus : pageStatus).end();
    }).listen(0, "127.0.0.1");
    t.after(() => server.close());
    await once(server, "listening");
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const url = `http://127.0.0.1:${address.port}/`;
    await assert.rejects(
      waitForLive(url, { timeoutMs: 60, retryMs: 5 }),
      new RegExp(`page HTTP ${initialPage}, /health HTTP ${initialHealth}`),
    );
    pageStatus = 200;
    healthStatus = 200;
    await waitForLive(url, { timeoutMs: 1000, retryMs: 5 });
  });
}

test("release check distinguishes a matching, lagging and unknown deployed commit", async (t) => {
  const main = "a".repeat(40);
  let commit: unknown = main.toUpperCase();
  const server = createServer((_request, response) => {
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ ok: true, commit }));
  }).listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const url = `http://127.0.0.1:${address.port}/`;
  assert.deepEqual(await deploymentStatus(url, main), {
    message: `Deployment commit matches main: ${main}`,
    lagging: false,
  });
  commit = "b".repeat(40);
  assert.deepEqual(await deploymentStatus(url, main), {
    message: `Deployment is behind main: live ${commit}, main ${main}`,
    lagging: true,
  });
  commit = undefined;
  assert.deepEqual(await deploymentStatus(url, main), {
    message: "Deployment commit: unknown (/health has no valid commit).",
    lagging: false,
  });
});
