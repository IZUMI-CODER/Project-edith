import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { newWorld, until } from "./world.js";

let w;
before(async () => { w = await newWorld(); });
after(() => w.close());

test("two families with the same names never see or ring each other", async () => {
  const a = await w.family("Same", "Huda");
  const b = await w.family("Same", "Huda");
  const phoneA = await w.pairedPhone(a.browser, "Dad");
  const phoneB = await w.pairedPhone(b.browser, "Dad");
  const live = await b.browser.live();

  const { alert } = await a.browser.post("/alerts", { kind: "call", message: "private" });
  await phoneA.next("alert");
  assert.equal(phoneB.got.length, 0);
  assert.ok(!w.sends.some((s) => s.token === phoneB.push));

  // Everything B could try with things it learned about A.
  const asB = b.browser;
  assert.equal((await asB.get(`/alerts/${alert.id}`)).status, 404);
  assert.equal((await asB.post(`/alerts/${alert.id}/stop`)).status, 404);
  assert.equal((await asB.post(`/alerts/${alert.id}/retry`)).status, 404);
  assert.equal((await asB.post("/alerts", { kind: "call", phones: [phoneA.id] })).error, "no_phones");
  assert.equal((await asB.patch(`/phones/${phoneA.id}`, { name: "Mine" })).status, 200);
  await asB.del(`/phones/${phoneA.id}`);
  assert.equal((await asB.post(`/phones/${phoneA.id}/code`)).status, 404);
  assert.equal((await phoneB.api("POST", "/phone/events", { events: [{ alert: alert.id, state: "ringing" }] })).status, 200);
  assert.equal((await phoneB.voice(alert.id)).status, 404);

  const seenByA = await a.browser.get("/me");
  assert.deepEqual(seenByA.phones.map((p) => p.name), ["Dad"]);
  assert.equal(seenByA.alerts[0].phones[0].ringing, null, "B's phone can't answer for A's");
  const seenByB = await asB.get("/me");
  assert.equal(seenByB.alerts.length, 0);
  assert.ok(!JSON.stringify(seenByB).includes("private"));
  assert.equal(live.news.filter((n) => n.type === "alert").length, 0);
});

test("mixing one family's code with another family's key gets nothing", async () => {
  const a = await w.family();
  const b = await w.family();
  const swap = Object.values(b.browser.jar)[0].split(".");
  const forged = w.browser();
  forged.jar["__Host-edith"] = [a.code.replace("-", ""), swap[1], swap[2]].join(".");
  assert.equal((await forged.get("/me")).status, 401);
  assert.equal((await forged.live()).status, 401);
  forged.jar["__Host-edith"] = [swap[0], swap[1], "x".repeat(43)].join("."); // a sign-in's id without its secret
  assert.equal((await forged.get("/me")).status, 401);
  assert.equal((await forged.live()).status, 401);
  assert.equal((await forged.uploadVoice(crypto.randomUUID(), Buffer.from("x"))).status, 401);
  forged.jar["__Host-edith"] = ["0123456789", swap[1], swap[2]].join(".");
  assert.equal((await forged.get("/me")).status, 401);
  assert.equal((await w.browser().get("/me")).status, 401);
});

test("everyone in a family is equal: someone invited can manage phones, people and the family", async () => {
  const { browser: first } = await w.family();
  const phone = await w.pairedPhone(first, "Kitchen");
  const sami = w.browser();
  await sami.post("/join", { token: (await first.post("/links")).token, name: "Sami" });
  const seen = await sami.get("/me");
  assert.ok(!JSON.stringify(seen).toLowerCase().includes("owner"), "nobody is marked as in charge");
  const { id } = (await first.get("/me")).me;
  const { phone: added } = await sami.post("/phones", { name: "New" });
  const allowed = [
    ["post", `/phones/${phone.id}/code`], ["patch", `/phones/${phone.id}`, { name: "Roof" }], ["del", `/phones/${added}`],
    ["patch", `/members/${id}`, { name: "Huda M" }], ["post", "/links"], ["post", "/links", { member: id }],
    ["patch", "/family", { name: "Home" }], ["post", "/family/recovery"], ["del", "/alerts"],
  ];
  for (const [method, path, input] of allowed) assert.equal((await sami[method](path, input)).status, 200, `${method} ${path}`);
  assert.equal((await sami.post("/owner", { password: "sunny day 42" })).status, 404, "and nobody can take charge");
});

test("you can only sign out your own devices", async () => {
  const { browser: first } = await w.family();
  const sami = w.browser();
  await sami.post("/join", { token: (await first.post("/links")).token, name: "Sami" });
  const theirs = (await first.get("/me")).me.devices[0].id;
  assert.equal((await sami.del(`/devices/${theirs}`)).status, 404);
  assert.equal((await first.get("/me")).status, 200);
});

test("a join link works once, and only until it expires", async () => {
  const { browser: owner } = await w.family();
  const { token } = await owner.post("/links");
  assert.equal((await w.browser().post("/link", { token })).family, "Rashid");
  assert.equal((await w.browser().post("/join", { token, name: "Huda" })).error, "name_taken");
  assert.equal((await w.browser().post("/join", { token, name: "Sami" })).status, 200);
  assert.equal((await w.browser().post("/join", { token, name: "Eve" })).error, "link_used");
  const parts = token.split(".");
  assert.equal((await w.browser().post("/link", { token: `${parts[0]}.${parts[1]}.${"x".repeat(43)}` })).status, 410);
});

test("removing someone signs out all their devices at once", async () => {
  const { browser: owner } = await w.family();
  const sami = w.browser();
  await sami.post("/join", { token: (await owner.post("/links")).token, name: "Sami" });
  const live = await sami.live();
  const { id } = (await sami.get("/me")).me;
  await owner.del(`/members/${id}`);
  assert.equal((await sami.get("/me")).status, 401);
  assert.equal((await sami.post("/alerts", { kind: "call" })).status, 401);
  await until(() => live.cutOff(), "the open page to be cut off");
});

test("the last person can't be removed", async () => {
  const { browser } = await w.family();
  const { me } = await browser.get("/me");
  assert.equal((await browser.del(`/members/${me.id}`)).error, "last_person");
});

test("settings follow the person to another device", async () => {
  const { browser } = await w.family();
  const prefs = { face: "night", accent: "amber", quick: ["Dinner"] };
  assert.equal((await browser.put("/me/prefs", { prefs })).status, 200);
  const { me } = await browser.get("/me");
  const other = w.browser();
  await other.post("/join", { token: (await browser.post("/links", { member: me.id })).token });
  assert.deepEqual((await other.get("/me")).me.prefs, prefs);
  assert.equal((await other.get("/me")).me.id, me.id);
  assert.equal((await browser.put("/me/prefs", { prefs: { x: "y".repeat(9000) } })).status, 400);
});

test("deleting the family silences its phones and forgets everything", async () => {
  const { browser, code } = await w.family();
  const phone = await w.pairedPhone(browser, "Kitchen");
  assert.equal((await browser.del("/family", { name: "wrong" })).error, "name_mismatch");
  assert.equal((await browser.del("/family", { name: "rashid" })).status, 200);
  await until(() => phone.cutOff(), "the phone to be cut off");
  assert.equal(await phone.open("/api/v1/phone/listen", { authorization: `Bearer ${phone.key}` }), 410);
  assert.equal((await browser.get("/me")).status, 401);
  assert.equal((await w.browser().post("/sign-in", { family: code, name: "Huda", password: "sunny day 42" })).error, "wrong_sign_in");
});

test("another website can't use a signed-in browser", async () => {
  const { browser } = await w.family();
  await w.pairedPhone(browser, "Kitchen");
  const evil = { origin: "https://evil.example" };
  const body = JSON.stringify({ kind: "call" });
  assert.equal((await browser.raw("POST", "/api/v1/alerts", { body, headers: { ...evil, "content-type": "application/json" } })).status, 403);
  assert.equal((await browser.raw("POST", "/api/v1/alerts", { body, headers: { "content-type": "text/plain" } })).status, 415);
  assert.equal((await browser.live(evil)).status, 403);
  assert.equal((await browser.live()).status, 101);
  assert.match(browser.lastCookie, /^__Host-.*HttpOnly; Secure; SameSite=Strict/);
});
