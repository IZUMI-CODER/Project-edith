import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { newWorld, until } from "./world.js";

const MINUTE = 60_000;
let w;
before(async () => { w = await newWorld(); });
after(() => w.close());

test("a pairing code is random and works exactly once", async () => {
  const { browser } = await w.family();
  const { code, phone } = await browser.post("/phones", { name: "Kitchen" });
  assert.match(code, /^\w{4}-\w{4}$/);
  const first = w.phone();
  const second = w.phone();
  const results = await Promise.all([first.pair(code.toLowerCase()), second.pair(code)]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 410]);
  assert.equal(results.find((r) => r.status === 200).name, "Kitchen");
  assert.equal((await w.phone().pair(code)).error, "code_used");
  const again = await browser.post(`/phones/${phone}/code`);
  assert.notEqual(again.code, code);
});

test("same name, same family: still a different code every time", async () => {
  const { browser } = await w.family();
  const codes = new Set();
  const { code, phone } = await browser.post("/phones", { name: "Dad" });
  codes.add(code);
  for (let i = 0; i < 5; i++) codes.add((await browser.post(`/phones/${phone}/code`)).code);
  assert.equal(codes.size, 6);
  assert.equal((await w.phone().pair(code)).status, 410, "asking for a new code cancels the last one");
  assert.equal((await browser.post("/phones", { name: " dad " })).error, "phone_name_taken");
});

test("guessing pairing codes runs out", async () => {
  const phone = w.phone();
  const results = [];
  for (let i = 0; i < 21; i++) results.push((await phone.pair("ABCD-2345")).status);
  assert.deepEqual([results[0], results[19], results[20]], [410, 410, 429]);
});

test("removing a phone cuts it off at once, on both routes, for good", async () => {
  const { browser } = await w.family();
  const kept = await w.pairedPhone(browser, "Kept");
  const lost = await w.pairedPhone(browser, "Lost");
  await browser.del(`/phones/${lost.id}`);
  await until(() => lost.cutOff(), "its line to close");
  const { alert } = await browser.post("/alerts", { kind: "emergency" });
  await kept.next("alert");
  assert.deepEqual(alert.phones.map((p) => p.name), ["Kept"]);
  assert.equal(lost.got.length, 0);
  assert.ok(!w.sends.some((s) => s.token === lost.push));
  assert.equal(await lost.open("/api/v1/phone/listen", { authorization: `Bearer ${lost.key}` }), 410);
  for (const [method, path] of [["POST", "/phone/hello"], ["POST", "/phone/events"], ["GET", `/phone/voice/${alert.id}`]]) {
    assert.ok([404, 410].includes((await lost.api(method, path)).status), path);
  }
});

test("removing a phone also cancels a code it hasn't used yet", async () => {
  const { browser } = await w.family();
  const { code, phone } = await browser.post("/phones", { name: "Never" });
  await browser.del(`/phones/${phone}`);
  assert.equal((await w.phone().pair(code)).status, 410);
});

test("pairing again moves the name to the new phone and silences the old one", async () => {
  const { browser } = await w.family();
  const before_ = await w.pairedPhone(browser, "Dad");
  const { code } = await browser.post(`/phones/${before_.id}/code`);
  await browser.post("/alerts", { kind: "test" });
  await before_.next("alert"); // still rings until the new code is used
  const next = w.phone();
  await next.pair(code);
  await next.connect();
  await until(() => before_.cutOff(), "the old phone to be cut off");
  await browser.post("/alerts", { kind: "call", message: "new one only" });
  await next.next("alert");
  assert.ok(!before_.got.some((m) => m.message === "new one only"));
  assert.equal(await before_.open("/api/v1/phone/listen", { authorization: `Bearer ${before_.key}` }), 410);
});

test("renaming keeps the phone ringing", async () => {
  const { browser } = await w.family();
  const phone = await w.pairedPhone(browser, "Kichen");
  await browser.patch(`/phones/${phone.id}`, { name: "Kitchen" });
  const { alert } = await browser.post("/alerts", { kind: "call" });
  assert.equal(alert.phones[0].name, "Kitchen");
  await phone.next("alert");
});

test("the list shows what each phone still needs, and whether its line is open", async () => {
  const { browser } = await w.family();
  const phone = await w.pairedPhone(browser, "Kitchen");
  await browser.post("/phones", { name: "Later" });
  const list = (await browser.get("/me")).phones;
  assert.deepEqual(list.map((p) => [p.name, p.paired, p.line, p.old]), [["Kitchen", true, "live", false], ["Later", false, "off", false]]);
  assert.deepEqual(list[0].health, { battery: false });
  await phone.api("POST", "/phone/hello", { health: { battery: true, dnd: false, evil: "x" }, model: "ZTE Blade" });
  assert.deepEqual((await browser.get("/me")).phones[0].health, { dnd: false, battery: true, model: "ZTE Blade" });
});

test("a phone that unpairs itself stops ringing but keeps its place", async () => {
  const { browser } = await w.family();
  const phone = await w.pairedPhone(browser, "Kitchen");
  assert.equal((await phone.api("DELETE", "/phone")).status, 200);
  assert.equal((await browser.post("/alerts", { kind: "call" })).error, "no_phones");
  assert.deepEqual((await browser.get("/me")).phones.map((p) => p.paired), [false]);
});

test("voice messages: only the phones they were sent to, only while in the family", async () => {
  const { browser } = await w.family();
  const asked = await w.pairedPhone(browser, "Asked");
  const other = await w.pairedPhone(browser, "Other");
  const outsider = await w.pairedPhone((await w.family()).browser, "Asked");
  const sound = Buffer.alloc(200_000, 7);
  const voice = crypto.randomUUID();
  assert.equal((await browser.uploadVoice(voice, sound)).status, 200);
  const { alert } = await browser.post("/alerts", { kind: "call", voice, phones: [asked.id] });
  assert.equal((await asked.next("alert")).voice, "1");
  const got = await asked.voice(alert.id);
  assert.deepEqual([got.status, got.type, got.bytes.equals(sound)], [200, "audio/wav", true]);
  assert.equal((await other.voice(alert.id)).status, 404);
  assert.equal((await outsider.voice(alert.id)).status, 404);
  await browser.del(`/phones/${asked.id}`);
  assert.equal((await asked.voice(alert.id)).status, 404);
});

test("an alert doesn't wait for its recording; the phone gets it when it lands", async () => {
  const { browser } = await w.family();
  const phone = await w.pairedPhone(browser, "Kitchen");
  const voice = crypto.randomUUID();
  const { alert } = await browser.post("/alerts", { kind: "emergency", voice });
  await phone.next("alert");
  assert.equal((await phone.voice(alert.id)).status, 404);
  await browser.uploadVoice(voice, Buffer.from("sound"));
  assert.equal((await phone.voice(alert.id)).status, 200);
});

test("recordings are checked: size, type, and that you're signed in", async () => {
  const { browser } = await w.family();
  const id = () => crypto.randomUUID();
  assert.equal((await browser.uploadVoice(id(), Buffer.alloc(1_500_001))).status, 413);
  assert.equal((await browser.uploadVoice(id(), Buffer.from("x"), "text/html")).status, 400);
  assert.equal((await browser.uploadVoice("../x", Buffer.from("x"))).status, 404);
  assert.equal((await w.browser().uploadVoice(id(), Buffer.from("x"))).status, 401);
  for (let i = 0; i < 10; i++) assert.equal((await browser.uploadVoice(id(), Buffer.from("x"))).status, 200);
  assert.equal((await browser.uploadVoice(id(), Buffer.from("x"))).status, 429);
});

// Last, because it moves the clock.
test("codes and recordings expire on time", async () => {
  const { browser } = await w.family();
  const phone = await w.pairedPhone(browser, "Kitchen");
  const { code } = await browser.post("/phones", { name: "Slow" });
  const late = await browser.post("/phones", { name: "Slower" });
  const voice = crypto.randomUUID();
  await browser.uploadVoice(voice, Buffer.from("sound"));
  const { alert } = await browser.post("/alerts", { kind: "call", voice });
  await w.later(14 * MINUTE);
  assert.equal((await phone.voice(alert.id)).status, 200);
  await w.later(16 * MINUTE);
  assert.equal((await phone.voice(alert.id)).status, 404);
  await w.later(29 * MINUTE);
  assert.equal((await w.phone().pair(code)).status, 200);
  await w.later(31 * MINUTE);
  assert.equal((await w.phone().pair(late.code)).status, 410);
});
