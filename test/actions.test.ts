import { test } from "node:test";
import { once } from "node:events";
import assert from "node:assert/strict";
import { createAppServer } from "../src/server.ts";
import { botInput } from "../src/bot.ts";

test("two players can recover from invalid actions, retries and replay", async (t) => {
  let now = 1000;
  const server = createAppServer(() => now).listen(0, "127.0.0.1");
  t.after(() => {
    server.close();
  });
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = "http://127.0.0.1:" + address.port + "/mansion?";
  let code = "";
  async function post(key: string, query: string, status = 200) {
    const response = await fetch(base + "code=" + code + "&action=" + query, {
      method: "POST",
      headers: { "X-Mansion": "1", Authorization: key },
    });
    assert.equal(response.status, status, query);
    if (status === 429) assert.equal(response.headers.get("retry-after"), "1");
    return (await response.json()) as {
      code: string;
      key: string;
      id: number;
      step: number;
      seq: number;
      evidence: string;
      misses: number;
      left: number;
    };
  }
  const host = await post("", "create");
  code = host.code;
  const h = host.key,
    g = (await post("", "join")).key;
  const start = "start&id=0&seq=0";
  await post(h, start);
  const share = "share&id=1&step=0&seq=1&value=Journal";
  const shared = await post(h, share);
  const wrong = "solve&id=1&step=0&seq=0&value=0000";
  const result = await post(g, wrong);
  assert.equal(result.misses, 1);
  await post(g, wrong, 409);
  await post(h, share, 409);
  await post(h, start, 409);
  await post(g, "solve&id=1&step=0&seq=1&value=BAD!", 409);
  await post(g, "hint&id=1&step=0&seq=1&step=0", 400);
  await post(g, "unknown", 400);
  assert.deepEqual(await post(g, "sync"), result);
  const answer = botInput(0, shared.evidence)!.value;
  const solved = await post(g, "solve&id=1&step=0&seq=1&value=" + answer);
  assert.equal(solved.step, 1);
  await post(g, "share&id=1&step=0&seq=2&value=Safe", 409);
  assert.deepEqual(await post(g, "sync"), solved);
  now += 580000;
  await post(g, "sync");
  now += 21000;
  const replay = await post(h, "start&id=1&step=1&seq=2");
  assert.equal(replay.id, 2);
  assert.equal(replay.evidence, undefined);
  await post(h, "share&id=1&step=0&seq=3&value=Journal", 409);
  assert.deepEqual(await post(h, "sync"), replay);
  const stale = "hint&id=1&step=0&seq=2";
  for (let i = 0; i < 8; i++) await post(g, stale, 409);
  await post(g, stale, 429);
  await post(h, "share&id=2&step=0&seq=3&value=Journal");
  const snapshot = await post(g, "sync");
  assert.equal(snapshot.misses, 0);
  assert.ok(snapshot.evidence);
  assert.notEqual(snapshot.evidence, shared.evidence);
  now += 1000;
  await post(g, "hint&id=2&step=0&seq=2");
});
