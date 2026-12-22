// The phones and senders that exist today must come through the change untouched.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { codeForName, formatCode, topicForCode } from "../src/codes.js";
import { newWorld, OLD_PASSWORD, SECRET, until } from "./world.js";

const topicOf = async (name) => topicForCode(await codeForName(SECRET, name));

// The page people have open today, talking to the server the way it does now.
function oldPage(w, password = OLD_PASSWORD, sender = "Mohammed") {
  const browser = w.browser();
  return async (path, body) => {
    const res = await browser.raw(body ? "POST" : "GET", `/api${path}`, {
      headers: { "x-edith-password": password, "x-edith-sender": sender, ...(body && { "content-type": "application/json" }) },
      ...(body && { body: JSON.stringify(body) }),
    });
    return { status: res.status, ...(await res.json()) };
  };
}

async function oldSenderMovesIn(w, names = ["makia"], sender = "Mohammed") {
  const browser = w.browser();
  const phones = names.map((name, i) => ({ name, on: i === 0 })); // exactly what the first site saved in the browser
  const moved = await browser.post("/old-sign-in", { password: OLD_PASSWORD, sender, phones });
  assert.equal(moved.status, 200);
  return browser;
}

test("codes and topics come out exactly as installed phones expect", async () => {
  assert.equal(formatCode(await codeForName(SECRET, " SARA ")), "9Q87-5BDV-D95Q-8MSM");
  assert.equal(await topicOf("Sara"), "edith-9be91b25fc2cff545acd04de5e92b95401762f65fea40d28632b8896bf452b3d");
});

test("today's page and today's phone work together, before anyone does anything", async (t) => {
  const w = await newWorld();
  t.after(() => w.close());
  const topic = await topicOf("makia");
  const phone = w.oldPhone(topic);
  assert.equal(await phone.connect(), 101);
  const api = oldPage(w);
  assert.deepEqual(await api("/me"), { status: 200, email: "Mohammed", auth: "password" });

  const sound = Buffer.from("fake sound");
  const sent = await api("/send", { type: "alert", names: ["makia"], message: "Come up", voice: { mime: "audio/wav", data: sound.toString("base64") } });
  assert.deepEqual(sent, { status: 200, sent: ["makia"], failed: [], online: ["makia"] });
  const alert = await phone.next("alert");
  assert.match(alert.message, /Come up$/);
  assert.deepEqual([alert.sender, alert.voice], ["Mohammed", "1"]);
  const push = w.sends.find((s) => s.topic === topic);
  assert.equal(push.data.id, alert.id, "same id on both routes, or it would ring twice");
  assert.deepEqual((await phone.voice(alert.id)).bytes, sound);

  assert.deepEqual((await api("/send", { type: "stop", names: ["makia"] })).sent, ["makia"]);
  await phone.next("stop");
  assert.deepEqual([(await oldPage(w, "nope nope")("/me")).status, (await oldPage(w, "")("/me")).auth], [401, "password"]);
});

test("a sender's first visit swaps the shared password for a sign-in and keeps the phone list", async (t) => {
  const w = await newWorld();
  t.after(() => w.close());
  const phone = w.oldPhone(await topicOf("makia"));
  await phone.connect();
  const browser = await oldSenderMovesIn(w, ["makia", "Dad"]);
  const seen = await browser.get("/me");
  assert.deepEqual(seen.phones.map((p) => [p.name, p.old, p.paired]), [["makia", true, true], ["Dad", true, true]]);
  assert.deepEqual([seen.me.name, seen.me.owner, seen.family.needsOwner], ["Mohammed", false, true]);

  const { alert } = await browser.post("/alerts", { kind: "emergency", message: "Fire" });
  assert.equal((await phone.next("alert")).message, "EMERGENCY. Fire");
  const row = alert.phones.find((p) => p.name === "makia");
  assert.deepEqual([row.confirms, row.direct, row.push, row.received], [false, "sent", "sent", null]);

  await browser.post("/alerts", { kind: "test" });
  await until(() => phone.got.some((m) => /^THIS IS ONLY A TEST/.test(m.message)), "a clearly labelled test");
  await browser.post("/alerts", { kind: "call", message: "Dinner" });
  await until(() => phone.got.some((m) => m.message === "NOT AN EMERGENCY. Dinner"), "a clearly labelled call");
});

test("an old phone ignores repeats of an id, so a retry gets a new one, the same on both routes", async (t) => {
  const w = await newWorld();
  t.after(() => w.close());
  const topic = await topicOf("makia");
  const phone = w.oldPhone(topic);
  await phone.connect();
  const browser = await oldSenderMovesIn(w);
  const voice = crypto.randomUUID();
  await browser.uploadVoice(voice, Buffer.from("sound"));
  const { alert } = await browser.post("/alerts", { kind: "emergency", voice });
  await phone.next("alert");
  await browser.post(`/alerts/${alert.id}/retry`);
  const again = await until(() => phone.got.find((m) => m.type === "alert" && m.id !== alert.id), "a second ring");
  assert.ok(w.sends.some((s) => s.topic === topic && s.data.id === again.id));
  assert.equal((await phone.voice(again.id)).status, 200, "and the recording still opens");
});

test("one person takes charge, once; until then nobody can manage phones", async (t) => {
  const w = await newWorld();
  t.after(() => w.close());
  const first = await oldSenderMovesIn(w, ["makia"], "Mohammed");
  const second = await oldSenderMovesIn(w, ["Dad"], "Huda");
  assert.equal((await first.post("/phones", { name: "New" })).status, 403);
  const claimed = await first.post("/owner", { password: "sunny day 42" });
  assert.match(claimed.recovery, /^(\w{5}-){3}\w{5}$/);
  assert.equal((await second.post("/owner", { password: "sunny day 42" })).error, "has_owner");
  assert.deepEqual((await second.get("/me")).phones.map((p) => p.name), ["makia", "Dad"], "both senders' phones, in one shared list");
  assert.equal((await first.post("/phones", { name: "New" })).status, 200);

  await first.del("/family/old-password");
  assert.equal((await w.browser().post("/old-sign-in", { password: OLD_PASSWORD, sender: "Eve", phones: [] })).status, 401);
  assert.equal((await oldPage(w)("/me")).status, 401);
  assert.equal((await second.get("/me")).status, 200, "people who already moved in stay in");
});

test("removing one of today's phones stops it everywhere, and it can't come back by name", async (t) => {
  const w = await newWorld();
  t.after(() => w.close());
  const topic = await topicOf("makia");
  const phone = w.oldPhone(topic);
  await phone.connect();
  const browser = await oldSenderMovesIn(w, ["makia", "Dad"]);
  await browser.post("/owner", { password: "sunny day 42" });
  const { phones } = await browser.get("/me");
  await browser.del(`/phones/${phones[0].id}`);
  await until(() => phone.cutOff(), "its line to close");
  assert.equal(await phone.connect(), 410);
  const { alert } = await browser.post("/alerts", { kind: "emergency" });
  assert.deepEqual(alert.phones.map((p) => p.name), ["Dad"]);
  const viaOldPage = await oldPage(w)("/send", { names: ["makia"], message: "x" });
  assert.deepEqual([viaOldPage.status, viaOldPage.sent], [502, []]);
  await oldSenderMovesIn(w, ["makia"], "Huda");
  assert.deepEqual((await browser.get("/me")).phones.map((p) => p.name), ["Dad"]);
  assert.ok(!w.sends.some((s) => s.topic === topic));
});

test("moving one of today's phones to the new app: rings throughout, and the old code dies", async (t) => {
  const w = await newWorld();
  t.after(() => w.close());
  const topic = await topicOf("makia");
  const before_ = w.oldPhone(topic);
  await before_.connect();
  const browser = await oldSenderMovesIn(w);
  await browser.post("/owner", { password: "sunny day 42" });
  const { id } = (await browser.get("/me")).phones[0];
  const { code } = await browser.post(`/phones/${id}/code`);
  await browser.post("/alerts", { kind: "test" });
  await before_.next("alert"); // the new code alone changes nothing

  const now = w.phone();
  assert.equal((await now.pair(code)).name, "makia");
  await now.connect();
  await until(() => before_.cutOff(), "the old app to be cut off");
  assert.equal(await before_.connect(), 410);
  const count = w.sends.filter((s) => s.topic === topic).length;
  const viaOldPage = await oldPage(w)("/send", { names: ["makia"], message: "Still here?" });
  assert.deepEqual(viaOldPage.sent, ["makia"], "a page left open since before still reaches it");
  assert.equal((await now.next("alert")).message, "Still here?");
  assert.equal(w.sends.filter((s) => s.topic === topic).length, count, "nothing more goes to the old code");
  await browser.patch(`/phones/${id}`, { name: "Makia's ZTE" });
  const renamed = await oldPage(w)("/send", { names: ["makia"], message: "Renamed" });
  assert.deepEqual([renamed.sent, renamed.failed], [["makia"], []]);
  assert.equal((await browser.get("/me")).phones.length, 1, "and no ghost phone appears");
});

test("guessing the old password runs out for the guesser only", async (t) => {
  const w = await newWorld();
  t.after(() => w.close());
  const attacker = w.browser();
  const results = [];
  for (let i = 0; i < 9; i++) results.push((await attacker.post("/old-sign-in", { password: `guess ${i}` })).status);
  assert.deepEqual([results[7], results[8]], [401, 429]);
  assert.equal((await oldPage(w)("/me")).status, 200);
});

test("made-up lines can't crowd out real phones", async (t) => {
  const w = await newWorld();
  t.after(() => w.close());
  const { browser } = await w.family();
  const real = await w.pairedPhone(browser, "Kitchen");
  const statuses = await Promise.all(Array.from({ length: 205 }, (_, i) =>
    w.oldPhone(`edith-${String(i).padStart(64, "0")}`).connect().catch(() => 0)));
  assert.ok(statuses.filter((s) => s === 503).length >= 5);
  assert.equal(await real.connect(), 101);
});

test("the previous site can be put back on the new storage, and today's phones don't notice", async (t) => {
  const w = await newWorld();
  t.after(() => w.close());
  const phone = w.oldPhone(await topicOf("makia"));
  await phone.connect();
  const browser = await oldSenderMovesIn(w);
  await browser.post("/alerts", { kind: "call" });

  await w.run("rollback/index.js");
  const again = w.oldPhone(await topicOf("makia"));
  assert.equal(await again.connect(), 101);
  const api = oldPage(w);
  assert.equal((await api("/me")).status, 200);
  const sound = Buffer.from("sound");
  const sent = await api("/send", { names: ["makia"], message: "Rolled back", voice: { mime: "audio/wav", data: sound.toString("base64") } });
  assert.deepEqual([sent.sent, sent.online], [["makia"], ["makia"]]);
  const alert = await again.next("alert");
  assert.equal(alert.message, "Rolled back");
  assert.deepEqual((await again.voice(alert.id)).bytes, sound);

  await w.run("src/index.js");
  assert.equal((await browser.get("/me")).status, 200, "and forward again, still signed in");
});
