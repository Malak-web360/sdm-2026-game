import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { createAppServer } from "../src/server.ts";

test("the development server serves the browser entry page", async (context) => {
  const server = createAppServer().listen(0, "127.0.0.1");
  context.after(() => new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  await once(server, "listening");

  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const response = await fetch(`http://127.0.0.1:${address.port}/`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html/);
  assert.match(await response.text(), /<h1>Signal Garden<\/h1>/);
});
