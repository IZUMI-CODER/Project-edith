import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { Response } from "miniflare";
import { newWorld, until } from "./world.js";

let w;
before(async () => { w = await newWorld(); });
after(() => w.close());

test("an alert reaches the phone on both routes with the same id", async () => {
  const { browser } = await w.family();
  const phone = await w.pairedPhone(browser, "Kitchen");
  const { status, alert } = await browser.post("/alerts", { kind: "call", message: "Come up" });
  assert.equal(status, 200);
  const direct = await phone.next("alert");
  assert.deepEqual([direct.id, direct.kind, direct.message, direct.sender, direct.attempt], [alert.id, "call", "Come up", "Huda", "1"]);
  const push = w.sends.find((s) => s.token === phone.push);
  assert.equal(push.data.id, alert.id);
  assert.equal(push.android.priority, "HIGH");
  assert.deepEqual([alert.phones[0].direct, alert.phones[0].push], ["sent", "sent"]);
  for (const [key, value] of Object.entries(push.data)) {
    assert.equal(typeof value, "string");
    assert.ok(!["from", "notification", "message_type"].includes(key) && !/^(google|gcm)/.test(key), `Google reserves ${key}`);
  }
});

test("Google down: the direct line still delivers", async () => {
  const { browser } = await w.family();
  const phone = await w.pairedPhone(browser, "Kitchen");
  w.google = () => new Response("down", { status: 503 });
  const { status, alert } = await browser.post("/alerts", { kind: "call" });
  w.google = () => null;
  assert.equal(status, 200);
  await phone.next("alert");
  assert.deepEqual([alert.phones[0].direct, alert.phones[0].push], ["sent", "failed"]);
});

test("direct line down: Google still delivers, and nobody claims otherwise", async () => {
  const { browser } = await w.family();
  const phone = await w.pairedPhone(browser, "Kitchen");
  phone.ws.close(1000);
  await until(async () => (await browser.get("/me")).phones[0].line === "off", "the line to drop");
  const { alert } = await browser.post("/alerts", { kind: "call" });
  assert.deepEqual([alert.phones[0].direct, alert.phones[0].push], ["offline", "sent"]);
  assert.equal(alert.phones[0].received, null);
  assert.ok(w.sends.some((s) => s.token === phone.push && s.data.kind === "call"));
});

test("Google slow: the phone rings at once and the sender isn't left waiting", async () => {
  const { browser } = await w.family();
  const phone = await w.pairedPhone(browser, "Kitchen");
  w.slowGoogle = 4500;
  const started = Date.now();
  const { alert } = await browser.post("/alerts", { kind: "call" });
  const took = Date.now() - started;
  await phone.next("alert", 100);
  w.slowGoogle = 0;
  assert.ok(took < 3500, `took ${took} ms`);
  assert.equal(alert.phones[0].push, null, "not known yet, so not claimed");
  await until(async () => (await browser.get(`/alerts/${alert.id}`)).alert.phones[0].push === "sent", "the late push", 6000);
});

test("Google forgetting a phone doesn't stop the direct line, and a new push address is picked up", async () => {
  const { browser } = await w.family();
  const phone = await w.pairedPhone(browser, "Kitchen");
  w.google = () => new Response(JSON.stringify({ error: { details: [{ errorCode: "UNREGISTERED" }] } }), { status: 404 });
  await browser.post("/alerts", { kind: "test" });
  w.google = () => null;
  const second = await browser.post("/alerts", { kind: "test" });
  assert.deepEqual([second.alert.phones[0].direct, second.alert.phones[0].push], ["sent", "none"]);
  await phone.api("POST", "/phone/hello", { push: "fresh-address" });
  await browser.post("/alerts", { kind: "test" });
  assert.ok(w.sends.some((s) => s.token === "fresh-address"));
});

test("only the chosen phones ring", async () => {
  const { browser } = await w.family();
  const a = await w.pairedPhone(browser, "A");
  const b = await w.pairedPhone(browser, "B");
  await browser.post("/alerts", { kind: "call", phones: [b.id] });
  await b.next("alert");
  assert.equal(a.got.length, 0);
  assert.ok(!w.sends.some((s) => s.token === a.push));
});

test("an alert that went into a dead line arrives when the phone reconnects", async () => {
  const { browser } = await w.family();
  const phone = await w.pairedPhone(browser, "Kitchen");
  phone.ws.removeAllListeners("message"); // lost its network: the server can't tell yet
  const { alert } = await browser.post("/alerts", { kind: "call", message: "Come up" });
  assert.equal(alert.phones[0].received, null);
  await phone.connect();
  const late = await phone.next("alert");
  assert.deepEqual([late.id, late.kind, late.message, late.attempt], [alert.id, "call", "Come up", "1"]);
  assert.ok(Math.abs(Number(late.sent_at) - alert.at) < 1000, "it says when it was really sent");

  phone.report(alert.id, "received");
  await until(async () => (await browser.get(`/alerts/${alert.id}`)).alert.phones[0].received, "the confirmation");
  phone.got.length = 0;
  await phone.connect();
  await new Promise((r) => { setTimeout(r, 300); });
  assert.ok(!phone.got.some((m) => m.type === "alert"), "once it has it, it isn't sent again");
});

test("a phone that missed the stop hears it when it reconnects, not the alarm", async () => {
  const { browser } = await w.family();
  const phone = await w.pairedPhone(browser, "Kitchen");
  phone.ws.removeAllListeners("message");
  const { alert } = await browser.post("/alerts", { kind: "call" });
  await browser.post(`/alerts/${alert.id}/stop`);
  await phone.connect();
  assert.equal((await phone.next("stop")).id, alert.id);
  assert.ok(!phone.got.some((m) => m.type === "alert"));
});

test("a reconnecting phone doesn't ring for its dead lines, and still gets one copy per line", async () => {
  const { browser } = await w.family();
  const phone = await w.pairedPhone(browser, "Kitchen");
  for (let i = 0; i < 5; i++) await phone.connect();
  const { alert } = await browser.post("/alerts", { kind: "call" });
  await phone.next("alert");
  assert.equal(alert.phones.length, 1);
  assert.ok(phone.got.filter((m) => m.type === "alert").length <= 3);
});

test("status is only what the phone said, and arrives live", async () => {
  const { browser } = await w.family();
  const phone = await w.pairedPhone(browser, "Kitchen");
  const live = await browser.live();
  const { alert } = await browser.post("/alerts", { kind: "call" });
  const seen = () => live.news.filter((n) => n.type === "alert" && n.alert.id === alert.id).at(-1)?.alert.phones[0];
  assert.deepEqual([alert.phones[0].received, alert.phones[0].ringing], [null, null]);

  phone.report(alert.id, "received");
  await until(() => seen()?.received, "received");
  assert.equal(seen().ringing, null, "received isn't ringing");
  phone.report(alert.id, "ringing");
  await until(() => seen()?.ringing, "ringing");
  phone.report(alert.id, "dismissed");
  phone.report(alert.id, "replied", { reply: "coming" });
  await until(() => seen()?.reply === "coming" && seen().dismissed, "the reply");
  await phone.next("ack");
});

test("a report queued while offline is dated when it happened, over the other route too", async () => {
  const { browser } = await w.family();
  const phone = await w.pairedPhone(browser, "Kitchen");
  const { alert } = await browser.post("/alerts", { kind: "call" });
  const sent = await phone.api("POST", "/phone/events", { events: [{ alert: alert.id, state: "ringing", ago: 60_000 }] });
  assert.equal(sent.status, 200);
  const { now, alert: after_ } = await browser.get(`/alerts/${alert.id}`);
  assert.ok(Math.abs(now - after_.phones[0].ringing - 60_000) < 3000);
});

test("nonsense from a phone changes nothing", async () => {
  const { browser } = await w.family();
  const phone = await w.pairedPhone(browser, "Kitchen");
  const { alert } = await browser.post("/alerts", { kind: "call" });
  phone.ws.send("not json");
  phone.ws.send("[]");
  phone.report(alert.id, "sent = 1; DROP TABLE alerts");
  phone.report("made-up", "ringing");
  phone.report(alert.id, "ringing", { attempt: 9 });
  phone.report(alert.id, "replied", { reply: "<script>" });
  phone.report(alert.id, "received");
  const row = await until(async () => {
    const { alert: a } = await browser.get(`/alerts/${alert.id}`);
    return a.phones[0].received && a.phones[0];
  }, "the one real report");
  assert.deepEqual([row.ringing, row.reply], [null, null]);
});

test("a phone that couldn't ring says so", async () => {
  const { browser } = await w.family();
  const phone = await w.pairedPhone(browser, "Kitchen");
  const { alert } = await browser.post("/alerts", { kind: "call" });
  phone.report(alert.id, "problem", { problem: "blocked" });
  const row = await until(async () => (await browser.get(`/alerts/${alert.id}`)).alert.phones.find((p) => p.problem), "the problem");
  assert.deepEqual([row.problem, row.ringing, !!row.received], ["blocked", null, true]);
});

test("retry rings again and starts that phone's status over", async () => {
  const { browser } = await w.family();
  const phone = await w.pairedPhone(browser, "Kitchen");
  const { alert } = await browser.post("/alerts", { kind: "call" });
  phone.report(alert.id, "received");
  await until(async () => (await browser.get(`/alerts/${alert.id}`)).alert.phones[0].received, "received");
  const again = await browser.post(`/alerts/${alert.id}/retry`, { phones: [phone.id] });
  assert.deepEqual([again.alert.id, again.alert.phones[0].attempt, again.alert.phones[0].received], [alert.id, 2, null]);
  await until(() => phone.got.some((m) => m.type === "alert" && m.id === alert.id && m.attempt === "2"), "the second try");
});

test("stop reaches every phone on both routes and ends retries", async () => {
  const { browser } = await w.family();
  const phone = await w.pairedPhone(browser, "Kitchen");
  const { alert } = await browser.post("/alerts", { kind: "call" });
  const stopped = await browser.post(`/alerts/${alert.id}/stop`);
  assert.equal(stopped.alert.stoppedBy, "Huda");
  assert.equal((await phone.next("stop")).id, alert.id);
  assert.ok(w.sends.some((s) => s.token === phone.push && s.data.type === "stop" && s.data.id === alert.id));
  assert.equal((await browser.post(`/alerts/${alert.id}/retry`)).status, 409);
});

test("history remembers who sent what, newest first", async () => {
  const { browser } = await w.family();
  await w.pairedPhone(browser, "Kitchen");
  await browser.post("/alerts", { kind: "call", message: "one" });
  await browser.post("/alerts", { kind: "test", message: "two" });
  const { alerts, more } = await browser.get("/alerts");
  assert.deepEqual(alerts.map((a) => [a.kind, a.message, a.sender]), [["test", "two", "Huda"], ["call", "one", "Huda"]]);
  assert.equal(more, false);
  await browser.del("/alerts");
  assert.equal((await browser.get("/alerts")).alerts.length, 0);
});

test("a phone that confirms before Google has answered still shows as ringing", async () => {
  const { browser } = await w.family();
  const phone = await w.pairedPhone(browser, "Kitchen");
  w.slowGoogle = 800;
  try {
    const sending = browser.post("/alerts", { kind: "call" });
    const { id } = await phone.next("alert");
    phone.report(id, "received");
    phone.report(id, "ringing");
    const { alert } = await sending;
    assert.ok(alert.phones[0].ringing, "the answer to 'send' already knows");
  } finally { w.slowGoogle = 0; }
});

test("asking again after a lost reply doesn't ring twice", async () => {
  const { browser } = await w.family();
  const phone = await w.pairedPhone(browser, "Kitchen");
  const id = crypto.randomUUID();
  const [a, b] = await Promise.all([browser.post("/alerts", { id, kind: "call" }), browser.post("/alerts", { id, kind: "call" })]);
  assert.deepEqual([a.alert.id, b.alert.id], [id, id]);
  await phone.next("alert");
  assert.equal(phone.got.filter((m) => m.type === "alert").length, 1);
  assert.equal(w.sends.filter((s) => s.token === phone.push).length, 1);
});

test("bad requests are refused before anything rings", async () => {
  const { browser } = await w.family();
  assert.equal((await browser.post("/alerts", { kind: "call" })).error, "no_phones");
  const phone = await w.pairedPhone(browser, "Kitchen");
  for (const input of [{}, { kind: "loud" }, { kind: "call", message: "x".repeat(201) }, { kind: "call", phones: [] }, { kind: "call", phones: ["NOPE"] }]) {
    assert.equal((await browser.post("/alerts", input)).status, 400, JSON.stringify(input).slice(0, 40));
  }
  assert.equal(phone.got.length, 0);
});

test("a page still open from when there were two kinds sends an ordinary alert", async () => {
  const { browser } = await w.family();
  const phone = await w.pairedPhone(browser, "Kitchen");
  const { status, alert } = await browser.post("/alerts", { kind: "emergency", message: "Come up" });
  assert.deepEqual([status, alert.kind], [200, "call"]);
  assert.equal((await phone.next("alert")).kind, "call");
});

test("stats count alerts, not tests, and only your own", async () => {
  const { browser } = await w.family();
  const { browser: other } = await w.family("Other", "Eve");
  const phone = await w.pairedPhone(browser, "Lucy");
  const { alert } = await browser.post("/alerts", { kind: "call", message: "Kitchen" });
  await browser.post("/alerts", { kind: "test" });
  await phone.report(alert.id, "ringing");
  const { rows } = await browser.get("/stats");
  assert.deepEqual(rows.map((r) => [r.alert, r.name, r.message, r.confirms, r.answered]), [[alert.id, "Lucy", "Kitchen", true, null]]);
  assert.deepEqual((await other.get("/stats")).rows, []);
  assert.equal((await w.browser().get("/stats")).status, 401);
});
