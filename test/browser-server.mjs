// The test driver controls time over stdin. No test routes or public listener.
import { once } from "node:events";
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline";
import { createAppServer } from "../src/server.ts";

let now = 0;
const server = createAppServer(() => now).listen(0, "127.0.0.1");
await once(server, "listening");
stdout.write(`http://127.0.0.1:${server.address().port}\n`);
for await (const line of createInterface({ input: stdin })) {
  if (line === "expire") {
    now += 900001;
    stdout.write("expired\n");
  }
  if (line.startsWith("advance ")) now += Number(line.slice(8)) * 1000;
  if (line === "timeout") now += 20000;
}
server.close();
