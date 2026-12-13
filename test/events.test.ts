import { test } from "node:test";
import { once } from "node:events";
import assert from "node:assert/strict";
import WebSocket from "ws";
import { createAppServer } from "../src/server.ts";

test(
  "only authenticated rooms receive partner signals without puzzle data",
  { timeout: 8000 },
  async (t) => {
    const server = createAppServer().listen(0, "127.0.0.1");
    t.after(() => {
      server.close();
    });
    await once(server, "listening");
    const addr = server.address();
    assert.ok(addr && typeof addr !== "string");
    const host = "127.0.0.1:" + addr.port;
    const post = async (action: string, code = "", key = "") => {
      const response = await fetch(
        "http://" + host + "/mansion?action=" + action + "&code=" + code,
        { method: "POST", headers: { "X-Mansion": "1", Authorization: key } },
      );
      assert.equal(response.status, 200);
      return (await response.json()) as { code: string; key: string };
    };
    const { code, key } = await post("create");
    function connect(secret: string) {
      const ws = new WebSocket("ws://" + host + "/events");
      t.after(() => ws.terminate());
      ws.on("open", () => ws.send(code + ":" + secret));
      return ws;
    }
    assert.equal((await once(connect("invalid"), "close"))[0], 1008);
    const socket = connect(key);
    assert.equal(String((await once(socket, "message"))[0]), "sync");
    const update = once(socket, "message");
    await post("join", code);
    assert.equal(String((await update)[0]), "sync");
  },
);
