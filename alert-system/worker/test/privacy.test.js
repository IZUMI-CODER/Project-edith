import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { newWorld, until } from "./world.js";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const PASSWORD = "sunny day 42";

// Each test gets its own world, because most of them move the clock.
async function fresh(t) {
  const w = await newWorld();
  t.after(() => w.close());
  return w;
}

// Saving a recording asks the family to plan its clean-up but sends no alert and reads nothing,
// so the only thing that can empty the history afterwards is the alarm.
const wakeUp = (browser) => browser.uploadVoice(crypto.randomUUID(), Buffer.from("sound"));
const history = async (browser) => (await browser.get("/alerts")).alerts;

test("alerts are gone after 90 days even if nobody sends again", async (t) => {
  const w = await fresh(t);
  const { browser } = await w.family();
  await w.pairedPhone(browser, "Kitchen");
  await browser.post("/alerts", { kind: "emergency" });
  assert.equal((await history(browser)).length, 1);
  await w.later(91 * DAY);
  await wakeUp(browser);
  await until(async () => (await history(browser)).length === 0, "the alarm to clean the history", 10_000);
});

test("an alert from 89 days ago is still there", async (t) => {
  const w = await fresh(t);
  const { browser } = await w.family();
  await w.pairedPhone(browser, "Kitchen");
  await browser.post("/alerts", { kind: "call", message: "old one" });
  await w.later(89 * DAY);
  await wakeUp(browser);
  await browser.post("/alerts", { kind: "call", message: "new one" }); // this cleans too
  await new Promise((r) => { setTimeout(r, 2500); }); // longer than the alarm's one-second wait
  assert.deepEqual((await history(browser)).map((a) => a.message).sort(), ["new one", "old one"]);
});

// The databases are real files, so they can be read from outside without changing anything.
function triesLeft(w) {
  const root = w.mf.unsafeGetPersistPaths().get("do");
  const count = { family: 0, lobby: 0 };
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.name.endsWith(".sqlite")) {
        const db = new DatabaseSync(path, { readOnly: true });
        try {
          const has = (name) => db.prepare("SELECT 1 FROM sqlite_master WHERE name = ?").get(name);
          const rows = has("tries") ? db.prepare("SELECT COUNT(*) AS n FROM tries").get().n : 0;
          if (has("facts")) count.family += rows;
          else if (has("codes")) count.lobby += rows;
        } finally { db.close(); }
      }
    }
  };
  walk(root);
  return count;
}

test("counters of wrong guesses are deleted when their time is up, with nobody coming back", async (t) => {
  const w = await fresh(t);
  const { browser, code } = await w.family();
  const stranger = w.browser();
  for (let i = 0; i < 3; i++) await stranger.post("/sign-in", { family: code, name: "Huda", password: `wrong ${i}` });
  for (let i = 0; i < 3; i++) assert.equal((await w.phone().pair("ABCD-2345")).status, 410);
  const before = triesLeft(w);
  assert.ok(before.family > 0 && before.lobby > 0, `counters exist: ${JSON.stringify(before)}`);

  await w.later(25 * 60 * MINUTE);
  // Both only plan their clean-up here: a recording for the family, a pairing code for the lobby.
  await wakeUp(browser);
  await browser.post("/phones", { name: "Later" });
  await until(() => {
    const now = triesLeft(w);
    return now.family === 0 && now.lobby === 0;
  }, "the alarms to delete the counters", 10_000);
});

test("signing out clears the cookie", async (t) => {
  const w = await fresh(t);
  const { browser } = await w.family();
  const old = browser.jar["__Host-edith"];
  assert.ok(old);
  const res = await browser.raw("DELETE", "/api/v1/me/session", { body: "{}", headers: { "content-type": "application/json" } });
  assert.equal(res.status, 200);
  const cookie = res.headers.getSetCookie().find((c) => c.startsWith("__Host-edith="));
  assert.match(cookie, /^__Host-edith=;/);
  assert.equal([...cookie.matchAll(/Max-Age=(\d+)/g)].at(-1)[1], "0");

  const thief = w.browser();
  thief.jar["__Host-edith"] = old;
  assert.equal((await thief.get("/me")).status, 401);
  assert.equal((await browser.get("/me")).status, 401);
});

test("deleting the family leaves nothing", async (t) => {
  const w = await fresh(t);
  const { browser, code } = await w.family("Rashid");
  const phone = await w.pairedPhone(browser, "Kitchen");
  const unused = await browser.post("/phones", { name: "Never" });
  const old = browser.jar["__Host-edith"];
  assert.equal((await browser.del("/family", { name: "Rashid" })).status, 200);

  const sign = await w.browser().post("/sign-in", { family: code, name: "Huda", password: PASSWORD });
  assert.deepEqual([sign.status, sign.error], [401, "wrong_sign_in"]);
  assert.notEqual((await phone.api("POST", "/phone/hello")).status, 200);
  assert.notEqual((await phone.api("POST", "/phone/events", { events: [] })).status, 200);
  assert.equal((await w.phone().pair(unused.code)).status, 410);
  const thief = w.browser();
  thief.jar["__Host-edith"] = old;
  assert.equal((await thief.get("/me")).status, 401);
});
