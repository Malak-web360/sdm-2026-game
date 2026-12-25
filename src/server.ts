import { createServer } from "node:http";

import { readFileSync } from "node:fs";
import { mansion } from "./mansion.ts";

const homePage = readFileSync(new URL("./mansion.html", import.meta.url));

const art = readFileSync(new URL("./rooms.png", import.meta.url));
export function createAppServer(
  clock = () => Date.now(),
  deploymentCommit = process.env.RENDER_GIT_COMMIT,
) {
  const commit = /^[a-f0-9]{40}$/i.test(deploymentCommit ?? "")
    ? deploymentCommit!.toLowerCase()
    : undefined;
  const server = createServer((request, response) => {
    if (request.method === "GET" && request.url === "/rooms.png") {
      response.writeHead(200, { "Content-Type": "image/png" });
      response.end(art);
      return;
    }
    if (request.method === "GET" && request.url === "/health") {
      response.writeHead(200, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      response.end(JSON.stringify({ ok: true, ...(commit ? { commit } : {}) }));
      return;
    }

    if (request.method === "GET" && request.url === "/") {
      response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      response.end(homePage);
      return;
    }

    if (request.url?.startsWith("/mansion?")) return play(request, response);

    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found");
  });
  const play = mansion(server, clock);
  return server;
}
