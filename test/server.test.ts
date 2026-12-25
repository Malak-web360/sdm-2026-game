import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { createAppServer } from "../src/server.ts";

test("the development server serves the browser entry page", async (context) => {
  const server = createAppServer().listen(0, "127.0.0.1");
  context.after(
    () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  );
  await once(server, "listening");

  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const response = await fetch(`http://127.0.0.1:${address.port}/`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html/);
  assert.match(
    await response.text(),
    /<h1>\s*The Last <em>10 Minutes<\/em>\s*<\/h1>/,
  );
});

test("health distinguishes a live server from unknown routes", async (context) => {
  const server = createAppServer(() => 0, "invalid").listen(0, "127.0.0.1");
  context.after(() => {
    server.close();
  });
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}`;
  const response = await fetch(base + "/health");
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
  assert.equal((await fetch(base + "/unknown")).status, 404);
});

test("health identifies a valid deployment commit only", async (context) => {
  const commit = "A".repeat(40);
  const server = createAppServer(() => 0, commit).listen(0, "127.0.0.1");
  context.after(() => server.close());
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const response = await fetch(`http://127.0.0.1:${address.port}/health`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^application\/json/);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { ok: true, commit: commit.toLowerCase() });
});
