import { botInput } from "./bot.ts";
import { randomInt, randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";

export function round(now: number) {
  return {
    deadline: now + 120000,
    score: 0,
    step: 0,
    targets: [randomInt(4), randomInt(4)],
    ready: [false, false],
    nextBot: now + 2500,
    misses: 0,
  };
}
type Round = ReturnType<typeof round>;
export function status(r: Round, now: number) {
  return r.score === 12 ? "won" : now >= r.deadline ? "lost" : "playing";
}
export function choose(
  r: Round,
  seat: number,
  tile: number,
  step: number,
  now: number,
) {
  if (
    status(r, now) !== "playing" ||
    step !== r.step ||
    r.ready[seat] ||
    ![0, 1].includes(seat) ||
    ![0, 1, 2, 3].includes(tile)
  )
    return;
  if (tile !== r.targets[seat]) {
    r.misses++;
    r.deadline -= 5000;
  } else {
    r.ready[seat] = true;
    if (!r.ready.every(Boolean)) return;
    r.score++;
  }
  r.step++;
  r.ready = [false, false];
  r.targets = [randomInt(4), randomInt(4)];
  r.nextBot = now + 2500;
}

type Room = {
  keys: string[];
  bot: boolean;
  last: number;
  game?: Round;
  id: number;
};
export function garden() {
  const rooms = new Map<string, Room>();
  return (req: IncomingMessage, res: ServerResponse) => {
    const url = new URL("http://local" + req.url);
    const now = Date.now();
    const send = (data: object, code = 200) => {
      res.writeHead(code, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(data));
    };
    if (req.method !== "POST" || req.headers["x-garden"] !== "1")
      return send({ error: "Invalid request" }, 400);
    const arg = (name: string) => url.searchParams.get(name) ?? "";
    const action = arg("action");
    let code = arg("code");
    let key = req.headers.authorization;
    if (action === "create") {
      for (const [k, v] of rooms) if (now - v.last > 900000) rooms.delete(k);
      if (rooms.size >= 500)
        return send({ error: "Garden full. Try later." }, 503);
      do {
        code = randomUUID().slice(0, 6).toUpperCase();
      } while (rooms.has(code));
      key = randomUUID();
      rooms.set(code, { keys: [key], bot: false, last: now, id: 0 });
    }
    const room = rooms.get(code);
    if (!room || now - room.last > 900000)
      return send({ error: "Room missing or expired" }, 404);
    if (action === "join") {
      if (room.keys.length > 1 || room.bot)
        return send({ error: "Room full" }, 409);
      key = randomUUID();
      room.keys.push(key);
    }
    const seat = room.keys.indexOf(key ?? "");
    if (seat < 0) return send({ error: "Session expired" }, 403);
    room.last = now;
    if (seat === 0 && !room.game && room.keys.length === 1 && action === "bot")
      room.bot = !room.bot;
    if (
      seat === 0 &&
      action === "start" &&
      (room.bot || room.keys.length === 2) &&
      (!room.game || status(room.game, now) !== "playing")
    ) {
      room.game = round(now);
      room.id++;
    }
    const r = room.game;
    if (r && room.bot) {
      const input = botInput(r.targets[1], r.ready[1], r.nextBot, now);
      if (input !== undefined) choose(r, 1, input, r.step, now);
    }
    if (
      r &&
      action === "pick" &&
      arg("id") === String(room.id) &&
      /^[0-3]$/.test(arg("tile")) &&
      arg("step") === String(r.step)
    )
      choose(r, seat, Number(arg("tile")), r.step, now);
    send({
      code,
      key,
      seat,
      bot: room.bot,
      full: room.bot || room.keys.length === 2,
      id: room.id,
      phase: r ? status(r, now) : "lobby",
      score: r?.score,
      step: r?.step,
      ready: r?.ready,
      misses: r?.misses,
      target: r?.targets[seat],
      left: r && Math.max(0, Math.ceil((r.deadline - now) / 1000)),
    });
  };
}
