import { WebSocketServer, WebSocket } from "ws";
import type { Server } from "node:http";
import { botInput } from "./bot.ts";
import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";

import { mysteries } from "./puzzles.ts";
export function round(now: number, puzzles = mysteries()) {
  return {
    deadline: now + 600000,
    puzzles,
    step: 0,
    shared: false,
    hinted: false,
    hints: 0,
    misses: 0,
    nextBot: now + 2500,
  };
}
type Round = ReturnType<typeof round>;
export function status(r: Round, now: number) {
  return r.step === r.puzzles.length
    ? "won"
    : now >= r.deadline
      ? "lost"
      : "playing";
}
export function view(r: Round, seat: number) {
  const p = r.puzzles[r.step];
  if (!p) return {};
  const finder = seat === r.step % 2;
  return {
    finder,
    search: finder ? p.search : undefined,
    story: finder ? p.story : undefined,
    lock: finder ? undefined : p.lock,
    instruction: finder ? undefined : p.instruction,
    keys: finder ? undefined : p.keys,
    evidence: r.shared ? p.evidence : undefined,
    hint: r.hinted ? p.hint : undefined,
  };
}
export function act(
  r: Round,
  seat: number,
  step: number,
  action: string,
  value: string,
  now: number,
) {
  if (status(r, now) !== "playing" || step !== r.step || ![0, 1].includes(seat))
    return;
  const p = r.puzzles[step];
  const finder = seat === step % 2;
  if (action === "share" && finder && value === p.source && !r.shared) {
    r.shared = true;
    r.nextBot = now + 2500;
  } else if (action === "hint" && r.shared && !r.hinted) {
    r.hinted = true;
    r.hints++;
    r.deadline -= 15000;
  } else if (
    action === "solve" &&
    !finder &&
    r.shared &&
    value.length === 4 &&
    [...value].every((c) => p.keys.includes(c))
  ) {
    if (value !== p.solution) {
      r.misses++;
      r.deadline -= 10000;
      return true;
    }
    r.step++;
    r.hinted = r.shared = false;
    r.nextBot = now + 2500;
  } else return false;
  return true;
}
export function tick(r: Round, now: number) {
  if (now < r.nextBot || status(r, now) !== "playing") return;
  const input = botInput(r.step, view(r, 1).evidence);
  if (input) act(r, 1, r.step, input.action, input.value, now);
}
function playerActions() {
  return { seq: 0, recent: [] as number[] };
}
type Room = {
  actions: ReturnType<typeof playerActions>[];
  keys: string[];
  bot: boolean;
  last: number;
  seen: number[];
  game?: Round;
  id: number;
};
export function mansion(server: Server, clock = () => Date.now()) {
  const roomLifetime = 900000;
  const guestGrace = 120000;
  const rooms = new Map<string, Room>();
  const events = new WebSocketServer({
    server,
    path: "/events",
    maxPayload: 128,
  });
  const listeners = new Map<WebSocket, { room: Room; key: string }>();
  events.on("connection", (socket) => {
    const timeout = setTimeout(() => socket.terminate(), 5000);
    socket.on("error", () => socket.terminate());
    socket.on("close", () => {
      clearTimeout(timeout);
      listeners.delete(socket);
    });
    socket.on("message", (data) => {
      clearTimeout(timeout);
      const [code, key] = data.toString().split(":");
      const room = rooms.get(code);
      if (
        listeners.has(socket) ||
        !room ||
        clock() - room.last > roomLifetime ||
        !room.keys.includes(key)
      )
        return socket.close(1008);
      listeners.set(socket, { room, key });
      socket.send("sync");
    });
  });
  function releaseGuest(room: Room) {
    const dropped = room.keys.pop();
    room.seen.pop();
    room.actions.pop();
    for (const [socket, listener] of listeners)
      if (listener.room === room && listener.key === dropped)
        socket.terminate();
  }
  function notifyPartner(room: Room, key: string | undefined) {
    for (const [socket, listener] of listeners)
      if (
        listener.room === room &&
        listener.key !== key &&
        socket.readyState === WebSocket.OPEN &&
        !socket.bufferedAmount
      )
        socket.send("sync");
  }
  function expire(now: number) {
    for (const [code, room] of rooms)
      if (now - room.last > roomLifetime) rooms.delete(code);
  }
  const sweep = setInterval(() => {
    expire(clock());
    for (const [socket, { room }] of listeners)
      if (clock() - room.last > roomLifetime) socket.terminate();
  }, 60000);
  sweep.unref();
  server.once("close", () => clearInterval(sweep));
  return (req: IncomingMessage, res: ServerResponse) => {
    const url = new URL("http://local" + req.url);
    const now = clock();
    const send = (data: object, code = 200) => {
      res.writeHead(code, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(data));
    };
    if (req.method !== "POST" || req.headers["x-mansion"] !== "1")
      return send({ error: "Invalid request" }, 400);
    const arg = (name: string) => url.searchParams.get(name) ?? "";
    const action = arg("action");
    const value = arg("value");
    const fields = [...url.searchParams.keys()];
    if (
      new Set(fields).size !== fields.length ||
      fields.some(
        (f) => !["action", "code", "id", "step", "value", "seq"].includes(f),
      ) ||
      ![
        "create",
        "join",
        "leave",
        "sync",
        "start",
        "bot",
        "share",
        "solve",
        "hint",
      ].includes(action) ||
      value.length > 64 ||
      (value && action !== "share" && action !== "solve")
    )
      return send({ error: "Invalid action or parameters" }, 400);
    let code = arg("code");
    let key = req.headers.authorization;
    if (action === "create") {
      expire(now);
      if (rooms.size >= 500)
        return send(
          { error: "Mansion full. Try later.", reason: "server_full" },
          503,
        );
      do {
        code = randomUUID().slice(0, 6).toUpperCase();
      } while (rooms.has(code));
      key = randomUUID();
      rooms.set(code, {
        actions: [playerActions()],
        keys: [key],
        bot: false,
        last: now,
        seen: [now],
        id: 0,
      });
    }
    const room = rooms.get(code);
    if (!room || now - room.last > roomLifetime)
      return send({ error: "Room missing or expired" }, 404);
    // A replacement may never inherit an active player's clues.
    if (
      room.keys.length === 2 &&
      now - room.seen[1] >= guestGrace &&
      (!room.game || status(room.game, now) !== "playing")
    ) {
      releaseGuest(room);
    }
    if (action === "join") {
      if (room.keys.length > 1 || room.bot)
        return send({ error: "Room full" }, 409);
      key = randomUUID();
      room.keys.push(key);
      room.actions.push(playerActions());
    }
    const seat = room.keys.indexOf(key ?? "");
    if (seat < 0) return send({ error: "Session expired" }, 403);
    const player = room.actions[seat];
    if (!["create", "join", "sync"].includes(action)) {
      // Limit attempts independently of scoring. Keep recovery polling available.
      player.recent = player.recent.filter((time) => now - time < 1000);
      if (player.recent.length >= 8) {
        res.setHeader("Retry-After", "1");
        return send({ error: "Wait one second before trying again." }, 429);
      }
      player.recent.push(now);
      const game = room.game;
      if (
        arg("seq") !== String(player.seq) ||
        arg("id") !== String(room.id) ||
        arg("step") !== (game ? String(game.step) : "")
      )
        return send({ error: "Action out of date. Wait for sync." }, 409);
      if (action === "leave") {
        if (seat !== 1 || game)
          return send({ error: "Only a lobby guest can release a seat." }, 409);
        releaseGuest(room);
        notifyPartner(room, key);
        return send({ leftRoom: true });
      }
      if (seat === 0 && !game && room.keys.length === 1 && action === "bot") {
        room.bot = !room.bot;
      } else if (
        seat === 0 &&
        action === "start" &&
        (room.bot || room.keys.length === 2) &&
        (!game || status(game, now) !== "playing")
      ) {
        // Avoid repeating a clue from the immediately preceding game.
        let puzzles = mysteries();
        while (game && puzzles.some((p, i) => p.evidence === game.puzzles[i].evidence))
          puzzles = mysteries();
        room.game = round(now, puzzles);
        room.id++;
      } else if (!game || !act(game, seat, game.step, action, value, now)) {
        return send(
          { error: "Action unavailable for this player or lock." },
          409,
        );
      }
      player.seq++;
    }
    room.seen[seat] = now;
    room.last = now;
    const r = room.game;
    if (r && room.bot) tick(r, now);
    if (["join", "start", "share", "solve", "hint"].includes(action))
      notifyPartner(room, key);
    const phase = r ? status(r, now) : "lobby";
    send({
      code,
      key,
      seat,
      seq: player.seq,
      bot: room.bot,
      partnerAway: room.keys.length === 2 && now - room.seen[1 - seat] >= 15000,
      full: room.bot || room.keys.length === 2,
      id: room.id,
      phase,
      step: r?.step,
      misses: r?.misses,
      hints: r?.hints,
      left: r && Math.max(0, Math.ceil((r.deadline - now) / 1000)),
      ...(r && phase === "playing" ? view(r, seat) : {}),
    });
  };
}
