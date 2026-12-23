import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { readAlert, readPhone, WAIT_FOR_RING_MS } from "../public/app/core/status.js";
import { createDesk, SETTLE_MS } from "../public/app/core/desk.js";
import { Unreachable } from "../public/app/core/api.js";
import { readStats } from "../public/app/core/stats.js";
import { contrast, OPTIONS, paint, readPrefs } from "../public/app/core/prefs.js";
import { speak, WORDS } from "../public/app/core/words.js";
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

test("one press sends one alert, and a double tap still sends only one", async (t) => {
  const { desk, posts } = setup(t);
  await desk.refresh();
  desk.send("call");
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

test("cancelling while it's still being sent stops it, and it never shows up again", async (t) => {
  let answer;
  const { desk, calls, posts } = setup(t, { post: (input, all) => (all.at(-1).path === "/alerts" ? new Promise((r) => { answer = r; }) : {}) });
  await desk.refresh();
  desk.send("call");
  await flush();
  desk.giveUp();
  assert.ok(desk.get().sending, "a double tap on the button doesn't cancel");
  t.mock.timers.tick(SETTLE_MS + 1);
  desk.giveUp();
  const { id } = posts()[0].input;
  answer({ now: Date.now(), alert: { id, at: Date.now(), senderId: "me", phones: [] } });
  await flush();
  assert.equal(desk.get().alert, null);
  assert.equal(calls.filter((c) => c.path === `/alerts/${id}/stop`).length, 2, "once at once, and once it's known to have arrived");
});

test("the fun lines say ringing or found only when the phone said so", async () => {
  const { lines, phaseOf } = await import("../public/app/faces/button.js");
  const w = speak("en");
  const at = 1_000_000;
  const phone = (extra) => ({ id: "p1", name: "Leila", confirms: true, sent: at, direct: "sent", push: "sent", ...extra });
  const say = (talk, extra, later = 0) => {
    const s = { sending: null, prefs: { talk }, alert: { kind: "call", phones: [phone(extra)] } };
    const alert = readAlert(s.alert, at + later);
    return { phase: phaseOf(s, alert), ...lines(s, w, alert, phaseOf(s, alert), at + later) };
  };
  for (const talk of ["funny", "dramatic", "football", "plain"]) {
    for (let ms = 0; ms < 14_000; ms += 1000) {
      const now = say(talk, {}, ms);
      assert.equal(now.phase, "find");
      assert.doesNotMatch(now.say, /ringing|found|reached|on the way|\{/i);
    }
    assert.equal(say(talk, { received: at + 500, ringing: at + 900 }, 2000).phase, "ring");
    assert.match(say(talk, { ringing: at, reply: "coming", replied: at + 9000 }, 9000).say, /Leila/);
    assert.equal(say(talk, {}, 16_000).say, WORDS.en.no_response, "no jokes when it didn't get through");
  }
});

test("saved settings are checked, and ones from the earlier looks are ignored", () => {
  const p = readPrefs({ face: "night", color: "javascript:", shape: "square", quick: ["a", "", 3] }, "en");
  assert.deepEqual([p.color, p.shape, p.quick, p.face], ["orange", "square", ["a"], undefined]);
});

test("every word the screens ask for exists", () => {
  const files = readdirSync(public_ + "app", { recursive: true }).filter((f) => f.endsWith(".js") && !f.includes("vendor"));
  const asked = new Set(files.flatMap((f) => [...readFileSync(`${public_}app/${f}`, "utf8").matchAll(/w\.t\("(\w+)"/g)].map((m) => m[1])));
  for (const [key, all] of Object.entries(OPTIONS)) { asked.add(key === "text" ? "text_size" : `look_${key}`); for (const v of all) asked.add(key === "second" ? (v === "auto" ? "second_auto" : `color_${v}`) : `${key}_${v}`); }
  assert.deepEqual([...asked].filter((k) => !(k in WORDS.en)), []);
});

test("every color on every background can be read, with any second color", () => {
  for (const bg of OPTIONS.bg) for (const color of OPTIONS.color) for (const style of OPTIONS.style) {
    const p = paint({ ...readPrefs({ bg, color, style }, "en"), pattern: "stripes" });
    const where = `${bg} ${color} ${style}`;
    assert.ok(contrast(p.ink, p.paper) >= 4.5, `${where}: words ${contrast(p.ink, p.paper).toFixed(2)}`);
    assert.ok(contrast(p.soft, p.paper) >= 4.5, `${where}: soft words`);
    if (style !== "outline") assert.ok(contrast(p.capink, p.cap) >= 4.5, `${where}: button ${contrast(p.capink, p.cap).toFixed(2)}`);
    assert.ok(contrast(p.go, p.paper) >= 3, `${where}: lights`);
    assert.ok(contrast(p.css["--accent-ink"], p.css["--accent"]) >= 4.5, `${where}: menu buttons`);
  }
  for (const pattern of OPTIONS.pattern) assert.equal(!!paint(readPrefs({ pattern }, "en")).pattern, pattern !== "none", pattern);
});

test("the search always shows, and nothing is claimed that didn't happen", async () => {
  const { staged, SEARCH_MS } = await import("../public/app/faces/button.js");
  assert.equal(staged("ring", 300, true), "find");
  assert.equal(staged("unsure", 300, false), "find", "an old phone gets the search too");
  assert.equal(staged("ring", SEARCH_MS + 100, true), "found");
  assert.equal(staged("unsure", SEARCH_MS + 100, false), "unsure", "never 'found' if the phone didn't say so");
  assert.equal(staged("bad", SEARCH_MS + 100, false), "bad");
  for (const elapsed of [0, 1000, 5000, 9e9]) for (const real of ["find", "ready", "bad", "unsure"]) assert.notEqual(staged(real, elapsed, false), "ring");
});

test("the ticked maids get the alert, and the first one when nobody is ticked", async (t) => {
  const { desk, posts } = setup(t);
  await desk.refresh();
  assert.deepEqual(desk.recipients().map((p) => p.id), ["p1"]);
  desk.choose(["p1", "p2"]);
  desk.send("call");
  await flush();
  assert.deepEqual(posts()[0].input.phones, ["p1", "p2"]);
  desk.choose(["gone"]);
  assert.deepEqual(desk.recipients().map((p) => p.id), ["p1"], "a removed maid is never the only one");
});

test("stats add up", () => {
  const now = new Date(2026, 5, 15, 15).getTime();
  const at = (ago, hour) => new Date(2026, 5, 15 - ago, hour).getTime();
  const row = (alert, when, phone, extra) => ({ alert, at: when, message: "", stopped: false, phone, name: phone, confirms: true, answered: null, ...extra });
  const rows = [
    row("a", at(0, 13), "L", { answered: at(0, 13) + 8000, message: "Kitchen" }), row("a", at(0, 13), "M", { answered: at(0, 13) + 30_000, message: "Kitchen" }),
    row("b", at(1, 13), "L", { answered: at(1, 13) + 12_000, message: "Kitchen" }), row("c", at(8, 9), "L", {}), row("d", at(40, 9), "L", { stopped: true }), row("e", at(2, 13), "O", { confirms: false }),
  ];
  const all = readStats(rows, null, now);
  assert.deepEqual([all.total, all.today, all.week, all.busiest], [5, 1, 3, 13]);
  assert.deepEqual([all.days[13].n, all.days[12].n, all.days[5].n], [1, 1, 1]);
  assert.deepEqual(all.message, { text: "Kitchen", n: 2 });
  const leila = readStats(rows, "L", now);
  assert.deepEqual([leila.total, leila.usual, leila.fastest, leila.slowest, leila.answered], [4, 8000, 8000, 12_000, 67], "cancelled ones aren't held against them");
  assert.deepEqual([readStats(rows, "O", now).usual, readStats(rows, "O", now).answered], [null, null], "the old app can't say");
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
