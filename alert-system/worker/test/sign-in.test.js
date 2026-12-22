import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { newWorld } from "./world.js";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const PASSWORD = "sunny day 42";
let w;
before(async () => { w = await newWorld(); });
after(() => w.close());

const guess = (browser, family, password, name = "Huda") => browser.post("/sign-in", { family, name, password });

test("signing in needs the right family, name and password, and doesn't say which was wrong", async () => {
  const { code } = await w.family();
  assert.equal((await guess(w.browser(), code.toLowerCase().replace("-", " "), PASSWORD, " HUDA ")).status, 200);
  const wrong = [
    await guess(w.browser(), code, "sunny day 43"), await guess(w.browser(), code, PASSWORD, "Nobody"),
    await guess(w.browser(), "AAAAA-AAAAA", PASSWORD), await guess(w.browser(), "", ""),
  ];
  for (const r of wrong) assert.deepEqual([r.status, r.error], [401, "wrong_sign_in"]);
});

test("wrong guesses run out, and even the right password then waits", async () => {
  const { code } = await w.family();
  const stranger = w.browser();
  for (let i = 0; i < 8; i++) assert.equal((await guess(stranger, code, `wrong ${i}`)).status, 401);
  const blocked = await guess(stranger, code, PASSWORD);
  assert.deepEqual([blocked.status, blocked.error], [429, "too_many_tries"]);
  assert.ok(blocked.wait > 0 && blocked.wait <= 15 * 60);
});

test("guesses fired at the same moment are all counted", async () => {
  const { code } = await w.family();
  const stranger = w.browser();
  const results = await Promise.all(Array.from({ length: 20 }, (_, i) => guess(stranger, code, `wrong ${i}`)));
  assert.equal(results.filter((r) => r.status === 401).length, 8);
});

test("an attacker using every guess, from many places, can't stop the family", async () => {
  const { browser, code } = await w.family();
  const phone = await w.pairedPhone(browser, "Kitchen");
  // Someone who signed in here before and signed out, like a tablet in a drawer.
  const tablet = w.browser();
  await guess(tablet, code, PASSWORD);
  await tablet.del("/me/session");

  for (let i = 0; i < 9; i++) {
    const attacker = w.browser();
    await Promise.all(Array.from({ length: 8 }, (_, n) => guess(attacker, code, `wrong ${n}`)));
  }
  assert.equal((await guess(w.browser(), code, PASSWORD)).status, 429, "a device we've never seen has to wait");

  const { status } = await browser.post("/alerts", { kind: "emergency" });
  assert.equal(status, 200, "a signed-in device sends as if nothing happened");
  await phone.next("alert");
  assert.equal((await guess(tablet, code, PASSWORD)).status, 200, "a device we know has its own allowance");
  const { me } = await browser.get("/me");
  const { token } = await browser.post("/links", { member: me.id });
  assert.equal((await w.browser().post("/join", { token })).status, 200, "and a sign-in link works on a brand new one");
});

test("even the attacker's own connection can't lock out a signed-in device on it", async () => {
  const { browser, code } = await w.family();
  const attacker = w.browser(browser.ip);
  for (let i = 0; i < 9; i++) await guess(attacker, code, "wrong wrong");
  assert.equal((await browser.get("/me")).status, 200);
});

test("the recovery code sets a new password once, and other devices stay signed in", async () => {
  const { browser, code, recovery } = await w.family();
  assert.match(recovery, /^(\w{5}-){3}\w{5}$/);
  const locked = w.browser();
  assert.equal((await locked.post("/recover", { family: code, recovery: "AAAAA-AAAAA-AAAAA-AAAAA", password: "another good 1" })).error, "wrong_recovery");
  const back = await locked.post("/recover", { family: code, recovery: recovery.toLowerCase(), password: "another good 1" });
  assert.equal(back.status, 200);
  assert.notEqual(back.recovery, recovery);
  assert.equal((await locked.get("/me")).me.owner, true);
  assert.equal((await browser.get("/me")).status, 200);
  assert.equal((await guess(w.browser(), code, PASSWORD)).status, 401);
  assert.equal((await guess(w.browser(), code, "another good 1")).status, 200);
  assert.equal((await w.browser().post("/recover", { family: code, recovery, password: "third good 99" })).status, 401, "the old code is spent");
});

test("changing a password needs the current one; signing out is per device", async () => {
  const { browser, code } = await w.family();
  assert.equal((await browser.put("/me/password", { current: "nope", password: "brand new 55" })).error, "wrong_password");
  assert.equal((await browser.put("/me/password", { current: PASSWORD, password: "brand new 55" })).status, 200);
  const other = w.browser();
  await guess(other, code, "brand new 55");
  const { me } = await browser.get("/me");
  assert.equal(me.devices.length, 2);
  await browser.del(`/devices/${me.devices.find((d) => !d.current).id}`);
  assert.equal((await other.get("/me")).status, 401);
  assert.equal((await browser.get("/me")).status, 200);
});

test("weak passwords are turned down with a reason", async () => {
  const make = (password) => w.browser().post("/families", { family: "F", name: "N", password });
  assert.equal((await make("short")).error, "password_short");
  assert.equal((await make("aaaaaaaaaa")).error, "password_common");
  assert.equal((await make("password1")).error, "password_common");
  assert.equal((await w.browser().post("/families", { family: "", name: "N", password: PASSWORD })).error, "family_name_needed");
  assert.equal((await make("عائلتي الجميلة")).status, 200);
});

test("one connection can't create families endlessly", async () => {
  const browser = w.browser();
  // Getting the form wrong isn't an attempt.
  for (let i = 0; i < 8; i++) assert.equal((await browser.post("/families", { family: "F", name: "N", password: "short" })).error, "password_short");
  for (let i = 0; i < 5; i++) assert.equal((await browser.post("/families", { family: "F", name: "N", password: PASSWORD })).status, 200);
  assert.equal((await browser.post("/families", { family: "F", name: "N", password: PASSWORD })).status, 429);
});

// Last, because it moves the clock.
test("time heals a block, spends links, and never signs out a device in use", async () => {
  const { browser, code } = await w.family();
  const stranger = w.browser();
  for (let i = 0; i < 8; i++) await guess(stranger, code, "wrong wrong");
  const { token } = await browser.post("/links");
  await w.later(16 * MINUTE);
  assert.equal((await guess(stranger, code, PASSWORD)).status, 200);
  await w.later(25 * 60 * MINUTE);
  assert.equal((await w.browser().post("/link", { token })).error, "link_used");
  await w.later(390 * DAY);
  assert.equal((await browser.get("/me")).status, 200, "still signed in after 390 quiet days");
  assert.match(browser.lastCookie, /Max-Age=34560000/, "and good for another 400");
});
