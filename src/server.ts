import { createServer } from "node:http";

import { readFileSync } from "node:fs";
import { garden } from "./garden.ts";

const homePage = readFileSync(new URL("./garden.html", import.meta.url));

export function createAppServer() {
  const play = garden();
  return createServer((request, response) => {
    if (request.method === "GET" && request.url === "/health") {
      response.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      response.end(JSON.stringify({ ok: true }));
      return;
    }

    if (request.method === "GET" && request.url === "/") {
      response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      response.end(homePage);
      return;
    }

    if (request.url?.startsWith("/garden?")) return play(request, response);

    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found");
  });
}
