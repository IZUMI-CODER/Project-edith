import { DurableObject } from "cloudflare:workers";

// One Durable Object holding every phone's direct WebSocket, for all families. It pings
// all phones every 30 s so Wi-Fi extenders and NATs that cut "idle" connections never
// see this one as idle. The ping must come from here: a sleeping phone can't run a timer,
// but an arriving packet wakes it. It is one object on purpose, because each pinging
// object costs 2,880 free-tier requests a day however many phones it holds.
//
// Phones are found by tag. A family can only reach the tags of its own phones, because
// the tags are built by the Family object from its own storage.

const PING_MS = 30_000;
const VOICE_TTL_MS = 15 * 60_000;
const TOPIC_RE = /^edith-[0-9a-f]{64}$/;
const ID_RE = /^[0-9a-f-]{36}$/;
// A phone answers every fourth ping. The runtime replies by itself without waking (or
// billing) this object, and remembers when: that is how we know a line is really alive.
const HELLO = "hi";
const ALIVE_MS = 3 * 60_000;
const SOCKETS_PER_PHONE = 3;
const MAX_UNKNOWN = 200;

export class AlertHub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(HELLO, "ok"));
  }

  // ---- phones paired with their own key (the Worker has already checked it) ----

  async #accept(tag, attachment) {
    const { 0: client, 1: server } = new WebSocketPair();
    // A reconnecting phone leaves its old line half-open; don't let those pile up.
    const old = this.ctx.getWebSockets(tag);
    for (const ws of old.slice(0, Math.max(0, old.length - SOCKETS_PER_PHONE + 1))) this.#close(ws, 4000, "replaced");
    this.ctx.acceptWebSocket(server, [tag]);
    server.serializeAttachment({ ...attachment, since: Date.now() });
    server.send("ping");
    await this.scheduleAlarm();
    return new Response(null, { status: 101, webSocket: client });
  }

  #close(ws, code, reason) {
    try {
      ws.close(code, reason);
    } catch {
      // already gone
    }
  }

  // items: [{ tag, data }]. Says which tags had a line to write to. That isn't proof of
  // arrival: only the phone's own answer is.
  deliver(items) {
    const reached = {};
    for (const { tag, data } of items) {
      const payload = JSON.stringify(data);
      let n = 0;
      for (const ws of this.ctx.getWebSockets(tag)) {
        try {
          ws.send(payload);
          n++;
        } catch {
          // socket already gone; the runtime cleans it up
        }
      }
      reached[tag] = n > 0;
    }
    return reached;
  }

  // "live" = heard from in the last few minutes, "open" = there is a line (older apps
  // never answer pings, so this is all we can say), "off" = no line.
  presence(tags) {
    const now = Date.now();
    return Object.fromEntries(tags.map((tag) => {
      const sockets = this.ctx.getWebSockets(tag);
      if (!sockets.length) return [tag, "off"];
      const live = sockets.some((ws) => {
        const heard = this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() || 0;
        const a = ws.deserializeAttachment() || {};
        return a.phone && now - Math.max(heard, a.since || 0) < ALIVE_MS;
      });
      return [tag, live ? "live" : "open"];
    }));
  }

  kick(tag) {
    for (const ws of this.ctx.getWebSockets(tag)) this.#close(ws, 4001, "removed");
  }

  // Phones paired the original way listen on a topic, which works as their key.
  async allowTopic(topic) {
    await this.ctx.storage.put(`topic:${topic}`, "known");
  }

  async blockTopic(topic) {
    await this.ctx.storage.put(`topic:${topic}`, "removed");
    this.kick(topic);
  }

  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname === "/phone") {
      const family = url.searchParams.get("family");
      const phone = url.searchParams.get("phone");
      return this.#accept(phoneTag(family, phone), { family, phone });
    }

    if (url.pathname === "/listen") {
      const topic = url.searchParams.get("topic") || "";
      if (!TOPIC_RE.test(topic)) return new Response("bad topic", { status: 400 });
      const known = await this.ctx.storage.get(`topic:${topic}`);
      if (known === "removed") return new Response("this phone was removed", { status: 410 });
      if (!known) {
        // Nothing is ever sent to a topic we don't know, but someone could open thousands
        // of them. Cap those so they can't crowd out real phones.
        const unknown = this.ctx.getWebSockets("unknown").length;
        if (unknown >= MAX_UNKNOWN) return new Response("too many", { status: 503 });
      }
      return this.#acceptTopic(topic, !known);
    }

    // From here down: used only by rollback/index.js, the previous version of the site.
    if (url.pathname === "/broadcast" && request.method === "POST") {
      const { topics, data } = await request.json();
      const reached = this.deliver(topics.map((tag) => ({ tag, data })));
      return Response.json(Object.fromEntries(topics.map((t) => [t, reached[t] ? 1 : 0])));
    }

    if (url.pathname === "/voice/put" && request.method === "POST") {
      const { id, topics, mime, b64 } = await request.json();
      const data = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      await this.ctx.storage.put(`voice:${id}`, { mime, topics, at: Date.now(), data });
      await this.scheduleAlarm();
      return new Response("ok");
    }

    if (url.pathname === "/voice/get") {
      const id = url.searchParams.get("id") || "";
      const topic = url.searchParams.get("topic") || "";
      if (!ID_RE.test(id) || !TOPIC_RE.test(topic)) return new Response("bad request", { status: 400 });
      const voice = await this.ctx.storage.get(`voice:${id}`);
      if (!voice || !voice.topics.includes(topic) || Date.now() - voice.at > VOICE_TTL_MS) {
        return new Response("not found", { status: 404 });
      }
      return new Response(voice.data, { headers: { "content-type": voice.mime, "cache-control": "no-store" } });
    }

    return new Response("not found", { status: 404 });
  }

  async #acceptTopic(topic, unknown) {
    const { 0: client, 1: server } = new WebSocketPair();
    const old = this.ctx.getWebSockets(topic);
    for (const ws of old.slice(0, Math.max(0, old.length - SOCKETS_PER_PHONE + 1))) this.#close(ws, 4000, "replaced");
    this.ctx.acceptWebSocket(server, unknown ? [topic, "unknown"] : [topic]);
    server.send("ping");
    await this.scheduleAlarm();
    return new Response(null, { status: 101, webSocket: client });
  }

  async scheduleAlarm() {
    if ((await this.ctx.storage.getAlarm()) === null) {
      await this.ctx.storage.setAlarm(Date.now() + PING_MS);
    }
  }

  async alarm() {
    const sockets = this.ctx.getWebSockets();
    for (const ws of sockets) {
      try {
        ws.send("ping");
      } catch {
        // ignore; closed sockets drop out of getWebSockets()
      }
    }
    const voices = await this.ctx.storage.list({ prefix: "voice:" });
    let kept = 0;
    for (const [key, voice] of voices) {
      if (Date.now() - voice.at > VOICE_TTL_MS) await this.ctx.storage.delete(key);
      else kept++;
    }
    if (sockets.length || kept) await this.ctx.storage.setAlarm(Date.now() + PING_MS);
  }

  // A phone reporting what it did with an alert. Which phone it is comes from the
  // connection, never from the message.
  async webSocketMessage(ws, message) {
    const { family, phone } = ws.deserializeAttachment() || {};
    if (!family || !phone || typeof message !== "string" || message.length > 4000) return;
    let events;
    try {
      ({ events } = JSON.parse(message));
    } catch {
      return;
    }
    if (!Array.isArray(events)) return;
    const saved = await this.env.FAMILY.get(this.env.FAMILY.idFromName(family)).phoneEvents(phone, events);
    if (saved.ok) ws.send(JSON.stringify({ type: "ack", ids: events.map((e) => e.eid).filter(Boolean) }));
  }

  async webSocketClose(ws, code) {
    this.#close(ws, code === 1005 || code === 1006 ? 1000 : code, "bye");
  }

  async webSocketError() {}
}

export function phoneTag(family, phone) {
  return `phone:${family}:${phone}`;
}

export function isTopic(s) {
  return TOPIC_RE.test(s);
}

export function isAlertId(s) {
  return ID_RE.test(s);
}
