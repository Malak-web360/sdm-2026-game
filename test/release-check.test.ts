import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { waitForLive } from "../scripts/release-check.ts";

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
