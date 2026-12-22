import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { readPhone, WAIT_FOR_RING_MS } from "../public/app/core/status.js";
import { createDesk, ARMED_MS } from "../public/app/core/desk.js";
import { Unreachable } from "../public/app/core/api.js";
import { WORDS } from "../public/app/core/words.js";
import { stamped } from "../scripts/stamp.mjs";

const core = structuredClone(WORDS); // before office/words.js adds to it
const public_ = fileURLToPath(new URL("../public/", import.meta.url));

// ---- status ----

test("a phone is only shown as ringing when it said it was ringing", () => {
  const now = 1_000_000;
  const base = { sent: now - 1000, direct: "sent", push: "sent", confirms: true, received: null, ringing: null, problem: null, dismissed: null, reply: null };
  const key = (change, at = now) => readPhone({ ...base, ...change }, at).key;
  assert.equal(key({}), "sent");
  assert.equal(key({ received: now - 500 }), "received");
  assert.equal(key({ received: now - WAIT_FOR_RING_MS - 1 }), "never_rang");
  assert.equal(key({ received: now - 500, problem: "busy" }), "busy");
  assert.equal(key({ received: now - 500, problem: "silent" }), "could_not_ring");
  assert.equal(key({ received: now - 500, problem: "no_answer" }), "nobody_answered");
  assert.equal(key({ received: now - 500, ringing: now - 400 }), "ringing");
  assert.equal(key({ received: now - 500, ringing: now - 400, dismissed: now - 100 }), "answered");
  assert.equal(key({ received: now - 500, ringing: now - 400, reply: "ok", replied: now }), "says_ok");
  assert.equal(key({ received: now - 500, ringing: now - 400, reply: "coming", replied: now }), "says_coming");
  assert.equal(key({}, now + 60_000), "no_response"); // nothing received for a long time
  assert.equal(key({ direct: "failed", push: "failed" }), "not_sent");
  // A stopped alert is a property of the alert, not the phone: the phone is still never "ringing" unprompted.
  for (const change of [{}, { received: now }, { problem: "busy" }]) assert.notEqual(key(change), "ringing");
});

// ---- words ----

function compare(name, en, ar, path = "") {
  const plural = (v) => v && typeof v === "object" && !Array.isArray(v);
  for (const k of new Set([...Object.keys(en), ...Object.keys(ar)])) {
    const where = `${name} ${path}${k}`;
    assert.ok(k in en, `${where} is missing in English`);
    assert.ok(k in ar, `${where} is missing in Arabic`);
    const a = en[k], b = ar[k];
    if (plural(a) || plural(b)) {
      // Plural forms: each language has its own set, but needs "other"; plain text is fine in the other language.
      for (const v of [a, b]) {
        if (typeof v === "string") { assert.ok(v.trim(), `${where} is empty`); continue; }
        assert.ok(v.other, `${where} has no "other" form`);
        for (const [form, text] of Object.entries(v)) assert.ok(String(text).trim(), `${where}.${form} is empty`);
      }
      continue;
    }
    assert.equal(typeof a, typeof b, `${where}: English and Arabic are different kinds of value`);
    assert.equal(Array.isArray(a), Array.isArray(b), `${where}: list in one language only`);
    if (typeof a === "function") assert.equal(a.length, b.length, `${where}: different arity`);
    else if (typeof a === "string") { assert.ok(a.trim(), `${where} is empty in English`); assert.ok(b.trim(), `${where} is empty in Arabic`); }
    else if (Array.isArray(a)) {
      assert.ok(a.length && b.length, `${where} is an empty list`);
      assert.ok([...a, ...b].every((x) => String(x).trim()), `${where} has an empty item`);
    } else assert.ok(a != null, `${where} has no value`);
  }
}

test("every word exists in both English and Arabic, and none is empty", async () => {
  compare("core/words.js", core.en, core.ar);
  await import("../public/app/office/words.js");
  compare("office/words.js (with core)", WORDS.en, WORDS.ar);
});

// ---- the desk ----

const flush = () => new Promise((r) => setImmediate(r));

function setup(t, { post } = {}) {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: 1_000_000 });
  globalThis.document = { visibilityState: "hidden", addEventListener() {} };
  globalThis.window = { addEventListener() {} };
  const calls = [];
  let news = null;
  const api = {
    async call(method, path, input) {
      if (method === "GET" && path === "/me") {
        return { me: { id: "me", prefs: null }, family: { id: "f" }, members: [], phones: [{ id: "p1", paired: true }, { id: "p2", paired: true }], alerts: [] };
      }
      calls.push({ method, path, input });
      return post ? post(input, calls) : { now: Date.now(), alert: { id: input.id, at: Date.now(), senderId: "me", phones: [] } };
    },
    listen(fn) { news = fn; return () => {}; },
    putVoice: async () => {},
  };
  const desk = createDesk(api, { cache: { read: () => null, write() {}, writeLook() {}, readDone: () => [], writeDone() {}, clear() {} }, lang: "en" });
  return { desk, calls, news: (m) => news(m), posts: () => calls.filter((c) => c.path === "/alerts") };
}

test("one press on Emergency sends nothing", async (t) => {
  const { desk, posts } = setup(t);
  await desk.refresh();
  desk.arm();
  t.mock.timers.tick(ARMED_MS - 1);
  await flush();
  assert.equal(posts().length, 0);
});

test("two emergency presses less than half a second apart send nothing", async (t) => {
  const { desk, posts } = setup(t);
  await desk.refresh();
  desk.arm();
  t.mock.timers.tick(499);
  desk.fire();
  await flush();
  assert.equal(posts().length, 0);
});

test("two emergency presses more than half a second apart send exactly one emergency", async (t) => {
  const { desk, posts } = setup(t);
  await desk.refresh();
  desk.arm();
  t.mock.timers.tick(501);
  desk.fire();
  desk.fire();
  await flush();
  assert.equal(posts().length, 1);
  assert.equal(posts()[0].input.kind, "emergency");
});

test("pressing after the emergency cover has closed sends nothing until it is lifted again", async (t) => {
  const { desk, posts } = setup(t);
  await desk.refresh();
  desk.arm();
  t.mock.timers.tick(ARMED_MS + 1);
  desk.fire();
  await flush();
  assert.equal(posts().length, 0);
  desk.arm();
  t.mock.timers.tick(600);
  desk.fire();
  await flush();
  assert.equal(posts().length, 1);
});

test("Call sends with one press", async (t) => {
  const { desk, posts } = setup(t);
  await desk.refresh();
  desk.send("call");
  await flush();
  assert.equal(posts().length, 1);
  assert.equal(posts()[0].input.kind, "call");
});

test("a send that is tried again after being unreachable reuses the same id", async (t) => {
  let failed = false;
  const { desk, posts } = setup(t, {
    post(input) {
      if (!failed) { failed = true; throw new Unreachable("offline"); }
      return { now: Date.now(), alert: { id: input.id, at: Date.now(), senderId: "me", phones: [] } };
    },
  });
  await desk.refresh();
  desk.send("call");
  await flush();
  t.mock.timers.tick(1500);
  await flush();
  assert.equal(posts().length, 2);
  assert.equal(posts()[0].input.id, posts()[1].input.id);
  assert.ok(posts()[0].input.id);
});

test("live news that is newer than the answer to Send is not overwritten by it", async (t) => {
  let answer;
  const { desk, news, posts } = setup(t, { post: () => new Promise((r) => { answer = r; }) });
  await desk.refresh();
  desk.send("call");
  await flush();
  const id = posts()[0].input.id;
  const phone = (extra) => ({ id: "p1", sent: 1, ...extra });
  news({ type: "alert", now: 2000, alert: { id, at: 1, senderId: "me", phones: [phone({ received: 2, ringing: 3 })] } });
  answer({ now: 1000, alert: { id, at: 1, senderId: "me", phones: [phone({})] } });
  await flush();
  const shown = desk.get().alert;
  assert.equal(shown.id, id);
  assert.equal(shown.phones[0].ringing, 3);
});

// ---- the service worker ----

test("sw.js is stamped for the current files", () => {
  const now = readFileSync(`${public_}sw.js`, "utf8").replaceAll("\r\n", "\n");
  assert.ok(stamped() === now, 'public/sw.js is out of date with the site files: run "node scripts/stamp.mjs"');
});

test("every file sw.js lists exists", () => {
  const sw = readFileSync(`${public_}sw.js`, "utf8");
  const files = JSON.parse(sw.match(/const FILES = (\[[^\]]*\]);/)[1]);
  assert.ok(files.length > 10);
  for (const f of files) {
    const rel = f === "/" ? "index.html" : f.slice(1);
    assert.ok(existsSync(public_ + rel) || existsSync(`${public_}${rel}.html`), `${f} is listed in sw.js but missing under public/`);
  }
});
