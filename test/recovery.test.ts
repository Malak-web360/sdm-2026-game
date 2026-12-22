import { test } from "node:test";
import { once } from "node:events";
import assert from "node:assert/strict";
import { createAppServer } from "../src/server.ts";

test("reserve active seats, release disconnected guests and expire abandoned rooms", async (t) => {
  let now = 1000;
  const server = createAppServer(() => now).listen(0, "127.0.0.1");
  t.after(() => {
    server.close();
  });
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const port = address.port;
  let code = "";
  async function post(action: string, key = "", status = 200) {
    const response = await fetch(
      "http://127.0.0.1:" +
        port +
        "/mansion?action=" +
        (action === "start" ? "start&id=0&seq=0" : action) +
        "&code=" +
        code,
      { method: "POST", headers: { "X-Mansion": "1", Authorization: key } },
    );
    assert.equal(response.status, status);
    assert.match(response.headers.get("content-type") ?? "", /^application\/json/);
    return (await response.json()) as {
      code: string;
      key: string;
      seat: number;
      partnerAway: boolean;
      search?: string;
      lock?: string;
      phase: string;
      leftRoom?: boolean;
      error?: string;
    };
  }
  const host = await post("create");
  code = host.code;
  const departing = await post("join");
  const leave = "leave&id=0&seq=0";
  await post(leave, host.key, 409);
  await post("leave&id=0&seq=1", departing.key, 409);
  await post("join", "", 409);
  assert.equal((await post(leave, departing.key)).leftRoom, true);
  const first = await post("join");
  assert.notEqual(first.key, departing.key);
  await post("sync", departing.key, 403);
  assert.equal((await post(leave, departing.key, 403)).error, "Session expired");
  now += 15000;
  assert.equal((await post("sync", host.key)).partnerAway, true);
  await post("join", "", 409);
  assert.equal((await post("sync", first.key)).seat, 1);
  now += 120000;
  const next = await post("join");
  assert.notEqual(first.key, next.key);
  await post("sync", first.key, 403);
  assert.ok((await post("start", host.key)).search);
  await post(leave, next.key, 409);
  await post("leave&id=1&seq=0&step=0", next.key, 409);
  now += 130000;
  await post("join", "", 409);
  const guest = await post("sync", next.key);
  assert.equal(guest.seat, 1);
  assert.equal(guest.search, undefined);
  assert.ok(guest.lock);
  assert.equal((await post("sync", host.key)).partnerAway, false);
  now += 900001;
  await post("sync", host.key, 404);
  await post("sync", next.key, 404);
});
