// A whole Edith Alert to test against: the real Worker and its storage running in
// Cloudflare's own runtime, a stand-in for Google, and simulated people and phones.
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generateKeyPairSync } from "node:crypto";
import { build } from "esbuild";
import { Miniflare, Response } from "miniflare";
import WebSocket from "ws";

export const SITE = "https://edith.test";
export const SECRET = "test-secret-please-change";
export const OLD_PASSWORD = "correct horse battery";

const { privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" },
});
const ACCOUNT = JSON.stringify({ project_id: "proj", client_email: "svc@proj.example", private_key: privateKey });

const bundles = {};
function bundle(entry) {
  bundles[entry] ??= build({
    entryPoints: [new URL(`../${entry}`, import.meta.url).pathname], bundle: true, write: false, format: "esm",
    external: ["cloudflare:workers"],
  }).then((r) => r.outputFiles[0].text);
  return bundles[entry];
}

export async function until(check, what = "something", ms = 5000) {
  const end = Date.now() + ms;
  for (;;) {
    const value = await check();
    if (value) return value;
    if (Date.now() > end) throw new Error(`waited ${ms} ms for ${what}`);
    await new Promise((r) => { setTimeout(r, 15); });
  }
}

export async function newWorld({ entry = "src/index.js", google = true } = {}) {
  const folder = await mkdtemp(join(tmpdir(), "edith-"));
  const world = { sends: [], google: () => null, slowGoogle: 0, people: 0 };

  async function outside(request) {
    const url = new URL(request.url);
    if (url.hostname === "oauth2.googleapis.com") return Response.json({ access_token: "tok", expires_in: 3600 });
    if (url.hostname === "fcm.googleapis.com") {
      const { message } = await request.json();
      if (world.slowGoogle) await new Promise((r) => { setTimeout(r, world.slowGoogle); });
      const trouble = world.google(message);
      if (trouble) return trouble;
      world.sends.push(message);
      return Response.json({ name: "x" });
    }
    throw new Error(`unexpected request to ${url}`);
  }

  const options = async (offset, script) => ({
    modules: true,
    script: await bundle(script),
    compatibilityDate: "2025-09-01",
    durableObjects: {
      HUB: { className: "AlertHub", useSQLite: true },
      FAMILY: { className: "Family", useSQLite: true },
      LOBBY: { className: "Lobby", useSQLite: true },
    },
    durableObjectsPersist: folder,
    bindings: {
      CODE_SECRET: SECRET, SEND_PASSWORD: OLD_PASSWORD, TEST_CLOCK_OFFSET_MS: String(offset),
      ...(google && { FCM_SERVICE_ACCOUNT: ACCOUNT }),
    },
    outboundService: outside,
  });

  const mf = new Miniflare(await options(0, entry));
  world.mf = mf;
  world.later = async (ms) => mf.setOptions(await options(ms, entry));
  world.run = async (script) => mf.setOptions(await options(0, script));
  world.close = async () => {
    await mf.dispose();
    await rm(folder, { recursive: true, force: true });
  };
  world.browser = (ip) => new Browser(world, ip);
  world.phone = () => new Phone(world);
  world.oldPhone = (topic) => new OldPhone(world, topic);

  // A family with an owner who is signed in.
  world.family = async (name = "Rashid", owner = "Huda") => {
    const browser = world.browser();
    const made = await browser.post("/families", { family: name, name: owner, password: "sunny day 42" });
    if (made.status !== 200) throw new Error(JSON.stringify(made));
    return { browser, recovery: made.recovery, code: (await browser.get("/me")).family.code };
  };
  world.pairedPhone = async (owner, name) => {
    const { code, phone: id } = await owner.post("/phones", { name });
    const phone = world.phone();
    phone.id = id;
    await phone.pair(code);
    await phone.connect();
    return phone;
  };
  return world;
}

// An ordinary WebSocket over the network, so closing behaves as it does for a real phone.
async function openLine(world, path, headers, line) {
  const base = await world.mf.ready;
  const ws = new WebSocket(new URL(path, base), { headers: { origin: base.origin, ...headers } });
  ws.on("message", (m) => line.onMessage(String(m)));
  ws.on("error", () => {});
  return new Promise((resolve) => {
    ws.on("open", () => { line.ws = ws; resolve(101); });
    ws.on("unexpected-response", (_, res) => { ws.terminate(); resolve(res.statusCode); });
  });
}

function nextAddress(world) {
  world.people += 1;
  return `10.0.${Math.floor(world.people / 250)}.${(world.people % 250) + 1}`;
}

export class Browser {
  constructor(world, ip) {
    this.world = world;
    this.ip = ip || nextAddress(world);
    this.jar = {};
  }

  headers(extra = {}) {
    const cookie = Object.entries(this.jar).map(([k, v]) => `${k}=${v}`).join("; ");
    return { "cf-connecting-ip": this.ip, origin: SITE, ...(cookie && { cookie }), ...extra };
  }

  async raw(method, path, { body, headers } = {}) {
    const res = await this.world.mf.dispatchFetch(SITE + path, { method, headers: this.headers(headers), body });
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(";");
      this.jar[pair.slice(0, pair.indexOf("="))] = pair.slice(pair.indexOf("=") + 1);
      this.lastCookie = c;
    }
    return res;
  }

  async call(method, path, input) {
    const res = await this.raw(method, `/api/v1${path}`, method === "GET" ? {} : {
      body: JSON.stringify(input ?? {}), headers: { "content-type": "application/json" },
    });
    return { status: res.status, ...(await res.json()) };
  }

  get(path) { return this.call("GET", path); }
  post(path, input) { return this.call("POST", path, input); }
  put(path, input) { return this.call("PUT", path, input); }
  patch(path, input) { return this.call("PATCH", path, input); }
  del(path, input) { return this.call("DELETE", path, input); }

  async uploadVoice(id, bytes, type = "audio/wav") {
    const res = await this.raw("PUT", `/api/v1/voice/${id}`, { body: bytes, headers: { "content-type": type } });
    return { status: res.status, ...(await res.json()) };
  }

  async live(headers) {
    const line = { news: [], onMessage: (m) => line.news.push(JSON.parse(m)), cutOff: () => line.ws.readyState > 1 };
    const { origin: _, ...own } = this.headers();
    line.status = await openLine(this.world, "/api/v1/live", { ...own, ...headers }, line);
    return line;
  }
}

class Line {
  constructor(world) {
    this.world = world;
    this.got = [];
    this.pings = 0;
  }

  // The other side has said goodbye.
  cutOff() {
    return this.ws.readyState > 1;
  }

  onMessage(m) {
    if (m === "ping") this.pings++;
    else if (m !== "ok") this.got.push(JSON.parse(m));
  }

  async open(path, headers) {
    this.pings = 0;
    const status = await openLine(this.world, path, headers, this);
    if (status === 101) await until(() => this.pings > 0, "first ping");
    return status;
  }

  // The last message of a type, once it arrives.
  next(type, ms) {
    return until(() => this.got.filter((m) => m.type === type).at(-1), `a "${type}" on the phone`, ms);
  }
}

// The current app: its own key, and it reports back.
export class Phone extends Line {
  constructor(world) {
    super(world);
    this.ip = nextAddress(world);
  }

  async api(method, path, input) {
    const res = await this.world.mf.dispatchFetch(`${SITE}/api/v1${path}`, {
      method, headers: { "cf-connecting-ip": this.ip, "content-type": "application/json", ...(this.key && { authorization: `Bearer ${this.key}` }) },
      body: method === "GET" ? undefined : JSON.stringify(input ?? {}),
    });
    const type = res.headers.get("content-type") || "";
    return { status: res.status, ...(type.includes("json") ? await res.json() : { bytes: Buffer.from(await res.arrayBuffer()), type }) };
  }

  async pair(code, extra = {}) {
    this.push = `push-${crypto.randomUUID()}`;
    const result = await this.api("POST", "/phone/pair", { code, push: this.push, app: 1001, health: { battery: false }, ...extra });
    if (result.status === 200) this.key = result.key;
    return result;
  }

  connect() {
    return this.open("/api/v1/phone/listen", { authorization: `Bearer ${this.key}` });
  }

  report(alert, state, extra = {}) {
    this.ws.send(JSON.stringify({ events: [{ alert, state, ...extra }] }));
  }

  voice(alert) {
    return this.api("GET", `/phone/voice/${alert}`);
  }
}

// The first app: listens on a topic made from its code, and can't report back.
export class OldPhone extends Line {
  constructor(world, topic) {
    super(world);
    this.topic = topic;
  }

  connect() {
    return this.open(`/api/listen?topic=${this.topic}`);
  }

  async voice(alert) {
    const res = await this.world.mf.dispatchFetch(`${SITE}/api/voice/${alert}?topic=${this.topic}`);
    return { status: res.status, bytes: Buffer.from(await res.arrayBuffer()) };
  }
}
