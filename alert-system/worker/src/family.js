import { DurableObject } from "cloudflare:workers";
import { clock } from "./clock.js";
import { ALPHABET, codeForName, normalizeCode, normalizeName, topicForCode } from "./codes.js";
import { parseServiceAccount, sendToToken, sendToTopic } from "./fcm.js";
import { phoneTag } from "./hub.js";
import { legacyText } from "./legacy-text.js";
import { dashed, hashPassword, randomCode, randomSecret, sameHex, sha256Hex } from "./secrets.js";

// Everything about one family, in that family's own private database. There is no way to
// ask this object about another family: every query runs against its own storage.

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export const LIMITS = {
  pairMinutes: 30,
  linkMinutes: 24 * 60,
  voiceMinutes: 15,
  sessionDays: 400, // the longest a browser will keep a cookie
  historyDays: 90,
  historyRows: 500,
  phones: 30,
  members: 30,
  voiceBytes: 1_500_000, // 30 s of 16 kHz WAV is about 1 MB; a stored value tops out at 2 MB
  voicesWaiting: 10,
  message: 200,
  name: 40,
  prefsBytes: 8_000,
};

export const KINDS = ["call", "test"];
// How long Google may hold an alert for a phone it can't reach. Much later than
// this, "come to the kitchen" is only confusing.
const PUSH_SECONDS = { call: 300, test: 120, stop: 600 };
const STATES = ["received", "ringing", "dismissed", "replied", "problem"];
const REPLIES = ["ok", "coming"];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const no = (status, error, extra = {}) => ({ ok: false, status, error, ...extra });
const yes = (extra = {}) => ({ ok: true, ...extra });

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS facts (key TEXT PRIMARY KEY, value TEXT);
  CREATE TABLE IF NOT EXISTS members (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL UNIQUE,
    owner INTEGER NOT NULL DEFAULT 0, salt TEXT, password TEXT, prefs TEXT, created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY, member TEXT NOT NULL, hash TEXT NOT NULL, label TEXT,
    created INTEGER NOT NULL, seen INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS known_devices (
    id TEXT PRIMARY KEY, member TEXT NOT NULL, hash TEXT NOT NULL, created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS links (
    id TEXT PRIMARY KEY, hash TEXT NOT NULL, member TEXT, owner INTEGER NOT NULL DEFAULT 0,
    expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS tries (key TEXT PRIMARY KEY, n INTEGER NOT NULL, resets INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS phones (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL UNIQUE,
    hash TEXT, push TEXT, topic TEXT, app INTEGER, health TEXT,
    code_expires INTEGER, paired INTEGER, seen INTEGER, created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS alerts (
    id TEXT PRIMARY KEY, kind TEXT NOT NULL, message TEXT NOT NULL, sender TEXT NOT NULL,
    sender_id TEXT, voice TEXT, at INTEGER NOT NULL, stopped INTEGER, stopped_by TEXT);
  CREATE INDEX IF NOT EXISTS alerts_at ON alerts (at);
  CREATE TABLE IF NOT EXISTS deliveries (
    alert TEXT NOT NULL, phone TEXT NOT NULL, name TEXT NOT NULL, confirms INTEGER NOT NULL,
    attempt INTEGER NOT NULL, sent INTEGER NOT NULL, direct TEXT, push TEXT,
    received INTEGER, ringing INTEGER, dismissed INTEGER, reply TEXT, replied INTEGER, problem TEXT,
    PRIMARY KEY (alert, phone));
  CREATE TABLE IF NOT EXISTS aliases (id TEXT PRIMARY KEY, alert TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS voices (
    id TEXT PRIMARY KEY, mime TEXT NOT NULL, data BLOB NOT NULL, expires INTEGER NOT NULL);
`;

function cleanName(value, max = LIMITS.name) {
  const name = String(value ?? "").replace(/\s+/g, " ").trim();
  return name && [...name].length <= max ? name : null;
}

// What's wrong with a new family's form, if anything. Asked before the attempt is counted,
// so nobody runs out of tries by typing a short password.
export function formProblem({ family, name, password }) {
  if (!cleanName(family)) return "family_name_needed";
  if (!cleanName(name)) return "name_needed";
  return passwordProblem(password);
}

function passwordProblem(password) {
  if (typeof password !== "string" || [...password].length < 8) return "password_short";
  if (password.length > 200) return "password_long";
  if (/^(.)\1+$/.test(password) || /^(12345678|123456789|1234567890|password|qwertyui|11223344)/i.test(password)) {
    return "password_common";
  }
  return null;
}

function withTimeout(promise, ms, what) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${what} timed out`)), ms); }),
  ]).finally(() => clearTimeout(timer));
}

export class Family extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.now = clock(env);
    this.exists = this.#rows("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'facts'").length > 0;
    if (this.exists) this.sql.exec(SCHEMA);
  }

  #rows(query, ...binds) {
    return this.sql.exec(query, ...binds).toArray();
  }

  #row(query, ...binds) {
    return this.#rows(query, ...binds)[0];
  }

  #fact(key) {
    return this.#row("SELECT value FROM facts WHERE key = ?", key)?.value;
  }

  #setFact(key, value) {
    this.sql.exec("INSERT OR REPLACE INTO facts VALUES (?, ?)", key, value);
  }

  get #hub() {
    return this.env.HUB.get(this.env.HUB.idFromName("hub"));
  }

  get #lobby() {
    return this.env.LOBBY.get(this.env.LOBBY.idFromName("lobby"));
  }

  // ---- starting a family ----

  async create({ code, name, lang, member, password, device }) {
    if (this.exists) return no(409, "family_exists");
    const familyName = cleanName(name);
    const memberName = cleanName(member);
    if (!familyName) return no(400, "family_name_needed");
    if (!memberName) return no(400, "name_needed");
    const weak = passwordProblem(password);
    if (weak) return no(400, weak);
    this.#begin(code, familyName, lang);
    const id = this.#addMember(memberName, true);
    await this.#setPassword(id, password);
    return yes({ ...(await this.#signedIn(id, device)), recovery: await this.#newRecovery() });
  }

  #begin(code, name, lang) {
    this.sql.exec(SCHEMA);
    this.exists = true;
    this.#setFact("code", code);
    this.#setFact("name", name);
    this.#setFact("lang", lang === "ar" ? "ar" : "en");
    this.#setFact("created", String(this.now()));
  }

  #addMember(name, owner = false) {
    const id = randomCode(8);
    this.sql.exec(
      "INSERT INTO members (id, name, name_key, owner, created) VALUES (?, ?, ?, ?, ?)",
      id, name, normalizeName(name), owner ? 1 : 0, this.now(),
    );
    return id;
  }

  async #setPassword(memberId, password) {
    const salt = randomSecret();
    const hash = await hashPassword(password, salt, this.env.CODE_SECRET);
    this.sql.exec("UPDATE members SET salt = ?, password = ? WHERE id = ?", salt, hash, memberId);
  }

  // Shown once, stored only as a hash. Using it makes a new one.
  async #newRecovery() {
    const code = randomCode(20);
    this.#setFact("recovery", await sha256Hex("edith-recovery-v1:" + code));
    return dashed(code, 5);
  }

  // ---- signing in ----

  // A device stays signed in until it signs out, is signed out by its owner, or isn't
  // used for 400 days. Limits on wrong guesses never touch it.
  async #signedIn(memberId, device) {
    const session = { id: randomCode(12), secret: randomSecret() };
    const known = { id: randomCode(12), secret: randomSecret() };
    const now = this.now();
    this.sql.exec("DELETE FROM sessions WHERE seen < ?", now - LIMITS.sessionDays * DAY);
    this.sql.exec("DELETE FROM known_devices WHERE created < ?", now - LIMITS.sessionDays * DAY);
    this.sql.exec(
      "INSERT INTO sessions VALUES (?, ?, ?, ?, ?, ?)",
      session.id, memberId, await sha256Hex(session.secret), String(device || "").slice(0, 60), now, now,
    );
    this.sql.exec("INSERT INTO known_devices VALUES (?, ?, ?, ?)", known.id, memberId, await sha256Hex(known.secret), now);
    const family = this.#fact("code");
    return { session: `${family}.${session.id}.${session.secret}`, known: `${family}.${known.id}.${known.secret}` };
  }

  async #whoIs(session) {
    if (!this.exists || !session) return null;
    const row = this.#row(
      `SELECT s.id AS session, s.hash, s.seen, m.id, m.name, m.owner, m.password, m.prefs
       FROM sessions s JOIN members m ON m.id = s.member WHERE s.id = ?`, session.id,
    );
    if (!row || !sameHex(row.hash, await sha256Hex(session.secret))) return null;
    if (this.now() - row.seen > DAY) this.sql.exec("UPDATE sessions SET seen = ? WHERE id = ?", this.now(), row.session);
    return row;
  }

  // Wrong guesses are counted per connection and per family, but a device that has signed
  // in here before has its own count. So someone guessing can use up a stranger's tries
  // and never a family member's.
  #tooMany(buckets) {
    const now = this.now();
    this.sql.exec("DELETE FROM tries WHERE resets <= ?", now);
    let wait = 0;
    for (const [key, limit] of buckets) {
      const row = this.#row("SELECT n, resets FROM tries WHERE key = ?", key);
      if (row && row.n >= limit) wait = Math.max(wait, Math.ceil((row.resets - now) / 1000));
    }
    return wait;
  }

  #countTry(buckets, by) {
    for (const [key, , minutes] of buckets) {
      this.sql.exec(
        "INSERT INTO tries VALUES (?, MAX(0, ?), ?) ON CONFLICT (key) DO UPDATE SET n = MAX(0, n + ?)",
        key, by, this.now() + minutes * MINUTE, by,
      );
    }
    this.ctx.waitUntil(this.#wakeToClean());
  }

  async #isKnown(known) {
    if (!known) return false;
    const row = this.#row("SELECT hash FROM known_devices WHERE id = ?", known.id);
    return !!row && sameHex(row.hash, await sha256Hex(known.secret));
  }

  async #guess(what, { ip, known }, check) {
    const buckets = (await this.#isKnown(known))
      ? [[`${what}:device:${known.id}`, 10, 15]]
      : [[`${what}:ip:${ip}`, 8, 15], [`${what}:family`, 60, 60]];
    const wait = this.#tooMany(buckets);
    if (wait) return no(429, "too_many_tries", { wait });
    // Count first, take it back if right: guesses sent at the same moment all count.
    this.#countTry(buckets, 1);
    const right = await check();
    if (right) this.#countTry(buckets, -1);
    return right || null;
  }

  async signIn({ name, password, ip, known, device }) {
    const wrong = no(401, "wrong_sign_in");
    if (!this.exists) return wrong;
    const result = await this.#guess("sign-in", { ip, known }, async () => {
      const member = this.#row("SELECT id, salt, password FROM members WHERE name_key = ?", normalizeName(name));
      // Hash even when there's no such person, so the time taken doesn't give it away.
      const hash = await hashPassword(String(password ?? ""), member?.salt || "nobody", this.env.CODE_SECRET);
      return member?.password && sameHex(hash, member.password) ? member.id : null;
    });
    if (!result) return wrong;
    if (result.ok === false) return result;
    return yes(await this.#signedIn(result, device));
  }

  async recover({ recovery, password, ip, known, device }) {
    const wrong = no(401, "wrong_recovery");
    if (!this.exists) return wrong;
    const weak = passwordProblem(password);
    if (weak) return no(400, weak);
    const result = await this.#guess("recovery", { ip, known }, async () =>
      sameHex(this.#fact("recovery"), await sha256Hex("edith-recovery-v1:" + normalizeCode(recovery))));
    if (!result) return wrong;
    if (result.ok === false) return result;
    const owner = this.#row("SELECT id FROM members WHERE owner = 1 ORDER BY created LIMIT 1");
    if (!owner) return wrong;
    await this.#setPassword(owner.id, password);
    return yes({ ...(await this.#signedIn(owner.id, device)), recovery: await this.#newRecovery() });
  }

  // Opening a one-time link: either a new person joining, or someone's other device.
  async lookAtLink({ id, secret }) {
    const link = await this.#link(id, secret);
    if (!link) return no(410, "link_used");
    const member = link.member && this.#row("SELECT name FROM members WHERE id = ?", link.member);
    return yes({ family: this.#fact("name"), lang: this.#fact("lang"), name: member?.name || null });
  }

  async #link(id, secret) {
    if (!this.exists) return null;
    const link = this.#row("SELECT * FROM links WHERE id = ?", id);
    if (!link || link.expires <= this.now() || !sameHex(link.hash, await sha256Hex(secret))) return null;
    if (link.member && !this.#row("SELECT id FROM members WHERE id = ?", link.member)) return null;
    return link;
  }

  async useLink({ id, secret, name, device }) {
    const link = await this.#link(id, secret);
    if (!link) return no(410, "link_used");
    let memberId = link.member;
    if (!memberId) {
      const clean = cleanName(name);
      if (!clean) return no(400, "name_needed");
      if (this.#row("SELECT id FROM members WHERE name_key = ?", normalizeName(clean))) return no(409, "name_taken");
      if (this.#count("members") >= LIMITS.members) return no(409, "too_many_members");
      this.sql.exec("DELETE FROM links WHERE id = ?", id);
      memberId = this.#addMember(clean, !!link.owner);
    } else {
      this.sql.exec("DELETE FROM links WHERE id = ?", id);
    }
    this.#tellSenders({ type: "family" });
    return yes(await this.#signedIn(memberId, device));
  }

  #count(table) {
    return this.#row(`SELECT COUNT(*) AS n FROM ${table}`).n;
  }

  // ---- what a signed-in person can do ----

  static ownersOnly = new Set([
    "clearHistory", "addPhone", "phoneCode", "renamePhone", "removePhone", "changeMember",
    "removeMember", "renameFamily", "newRecovery", "closeOldPassword", "deleteFamily",
  ]);

  async act(session, action, input) {
    const who = await this.#whoIs(session);
    if (!who) return no(401, "signed_out");
    if (Family.ownersOnly.has(action) && !who.owner) return no(403, "owners_only");
    const given = input && typeof input === "object" ? input : {};
    switch (action) {
      case "me": return this.#me(who);
      case "setPrefs": return this.#setPrefs(who, given);
      case "setPassword": return this.#changePassword(who, given);
      case "signOut": return { ...(await this.#signOut(who, who.session)), session: "" };
      case "signOutDevice": return this.#signOut(who, given.id);
      case "newLink": return this.#newLink(who, given);
      case "claimOwner": return this.#claimOwner(who, given);
      case "send": return this.#send(who, given);
      case "retry": return this.#retry(given);
      case "stop": return this.#stop(who, given);
      case "alert": return this.#oneAlert(given);
      case "history": return this.#history(given);
      case "clearHistory": return this.#clearHistory();
      case "addPhone": return this.#addPhone(given);
      case "phoneCode": return this.#phoneCode(given);
      case "renamePhone": return this.#renamePhone(given);
      case "removePhone": return this.#removePhone(given);
      case "changeMember": return this.#changeMember(given);
      case "removeMember": return this.#removeMember(given);
      case "renameFamily": return this.#renameFamily(given);
      case "newRecovery": return yes({ recovery: await this.#newRecovery() });
      case "closeOldPassword": return this.#closeOldPassword();
      case "deleteFamily": return this.#deleteFamily(given);
      default: return no(404, "not_found");
    }
  }

  async #me(who) {
    this.sql.exec("DELETE FROM tries WHERE resets <= ?", this.now());
    const phones = this.#rows("SELECT * FROM phones ORDER BY created, name");
    let lines = {};
    try {
      lines = await withTimeout(this.#hub.presence(phones.map((p) => this.#tag(p))), 1500, "hub");
    } catch (e) {
      console.error("presence unavailable", e.message);
    }
    const now = this.now();
    return yes({
      now,
      me: {
        id: who.id, name: who.name, owner: !!who.owner, hasPassword: !!who.password,
        prefs: JSON.parse(who.prefs || "{}"),
        devices: this.#rows("SELECT id, label, seen FROM sessions WHERE member = ? ORDER BY seen DESC", who.id)
          .map((d) => ({ ...d, current: d.id === who.session })),
      },
      family: {
        name: this.#fact("name"), code: dashed(this.#fact("code"), 5), lang: this.#fact("lang"),
        needsOwner: !this.#row("SELECT id FROM members WHERE owner = 1"),
        oldPassword: this.#fact("old_password") || null,
        hasRecovery: !!this.#fact("recovery"),
      },
      members: this.#rows("SELECT id, name, owner FROM members ORDER BY created").map((m) => ({ ...m, owner: !!m.owner })),
      phones: phones.map((p) => this.#phoneView(p, lines[this.#tag(p)], now)),
      alerts: this.#rows("SELECT * FROM alerts WHERE at > ? ORDER BY at DESC LIMIT 5", now - 15 * MINUTE)
        .map((a) => this.#alertView(a)),
    });
  }

  #phoneView(p, line, now) {
    const paired = !!(p.hash || p.topic);
    return {
      id: p.id, name: p.name, paired,
      old: !p.hash && !!p.topic, // paired with the first app: rings, can't report back
      line: line || "unknown", push: !!(p.push || p.topic), app: p.app,
      health: p.health ? JSON.parse(p.health) : null, seen: p.seen,
      codeExpires: p.code_expires > now ? p.code_expires : null,
    };
  }

  #setPrefs(who, { prefs }) {
    const text = JSON.stringify(prefs ?? {});
    if (typeof prefs !== "object" || Array.isArray(prefs) || text.length > LIMITS.prefsBytes) return no(400, "bad_request");
    this.sql.exec("UPDATE members SET prefs = ? WHERE id = ?", text, who.id);
    return yes();
  }

  async #changePassword(who, { current, password }) {
    const weak = passwordProblem(password);
    if (weak) return no(400, weak);
    if (who.password) {
      const member = this.#row("SELECT salt, password FROM members WHERE id = ?", who.id);
      const right = await this.#guess("change", { ip: who.session, known: null }, async () =>
        sameHex(member.password, await hashPassword(String(current ?? ""), member.salt, this.env.CODE_SECRET)));
      if (!right) return no(403, "wrong_password");
      if (right.ok === false) return right;
    }
    await this.#setPassword(who.id, password);
    return yes();
  }

  #signOut(who, sessionId) {
    // Your own devices, or anyone's if you're an owner.
    const row = this.#row("SELECT member FROM sessions WHERE id = ?", String(sessionId || ""));
    if (!row) return yes();
    if (row.member !== who.id && !who.owner) return no(403, "owners_only");
    this.sql.exec("DELETE FROM sessions WHERE id = ?", sessionId);
    this.#hangUp((a) => a.session === sessionId);
    return yes();
  }

  async #newLink(who, { member, owner }) {
    let target = null;
    if (member) {
      target = this.#row("SELECT id FROM members WHERE id = ?", String(member))?.id;
      if (!target) return no(404, "not_found");
    }
    if (target !== who.id && !who.owner) return no(403, "owners_only");
    const id = randomCode(12);
    const secret = randomSecret();
    const expires = this.now() + LIMITS.linkMinutes * MINUTE;
    this.sql.exec("DELETE FROM links WHERE expires <= ?", this.now());
    this.sql.exec("INSERT INTO links VALUES (?, ?, ?, ?, ?)", id, await sha256Hex(secret), target, owner && who.owner ? 1 : 0, expires);
    return yes({ token: `${this.#fact("code")}.${id}.${secret}`, expires });
  }

  #changeMember({ id, name, owner }) {
    const member = this.#row("SELECT * FROM members WHERE id = ?", String(id || ""));
    if (!member) return no(404, "not_found");
    if (name !== undefined) {
      const clean = cleanName(name);
      if (!clean) return no(400, "name_needed");
      const taken = this.#row("SELECT id FROM members WHERE name_key = ? AND id <> ?", normalizeName(clean), member.id);
      if (taken) return no(409, "name_taken");
      this.sql.exec("UPDATE members SET name = ?, name_key = ? WHERE id = ?", clean, normalizeName(clean), member.id);
    }
    if (owner !== undefined) {
      if (!owner && this.#lastOwner(member)) return no(409, "last_owner");
      this.sql.exec("UPDATE members SET owner = ? WHERE id = ?", owner ? 1 : 0, member.id);
    }
    this.#tellSenders({ type: "family" });
    return yes();
  }

  #lastOwner(member) {
    return member.owner && this.#rows("SELECT id FROM members WHERE owner = 1").length === 1;
  }

  #removeMember({ id }) {
    const member = this.#row("SELECT * FROM members WHERE id = ?", String(id || ""));
    if (!member) return yes();
    if (this.#lastOwner(member)) return no(409, "last_owner");
    for (const table of ["sessions", "known_devices", "links"]) {
      this.sql.exec(`DELETE FROM ${table} WHERE member = ?`, member.id);
    }
    this.sql.exec("DELETE FROM members WHERE id = ?", member.id);
    this.#hangUp((a) => a.member === member.id);
    this.#tellSenders({ type: "family" });
    return yes();
  }

  #renameFamily({ name, lang }) {
    if (name !== undefined) {
      const clean = cleanName(name);
      if (!clean) return no(400, "family_name_needed");
      this.#setFact("name", clean);
    }
    if (lang === "en" || lang === "ar") this.#setFact("lang", lang);
    this.#tellSenders({ type: "family" });
    return yes();
  }

  async #deleteFamily({ name }) {
    if (normalizeName(name) !== normalizeName(this.#fact("name"))) return no(400, "name_mismatch");
    for (const phone of this.#rows("SELECT * FROM phones")) await this.#cutOff(phone);
    this.#hangUp(() => true);
    await this.#lobby.dropCodes(this.#fact("code"), null);
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
    this.exists = false;
    return yes();
  }

  // ---- phones ----

  #tag(phone) {
    return phone.hash || !phone.topic ? phoneTag(this.#fact("code"), phone.id) : phone.topic;
  }

  async #addPhone({ name }) {
    const clean = cleanName(name);
    if (!clean) return no(400, "name_needed");
    if (this.#row("SELECT id FROM phones WHERE name_key = ?", normalizeName(clean))) return no(409, "phone_name_taken");
    if (this.#count("phones") >= LIMITS.phones) return no(409, "too_many_phones");
    const id = randomCode(8);
    this.sql.exec(
      "INSERT INTO phones (id, name, name_key, created) VALUES (?, ?, ?, ?)", id, clean, normalizeName(clean), this.now(),
    );
    this.#tellSenders({ type: "family" });
    return this.#phoneCode({ id });
  }

  // A fresh code replaces any earlier one. A phone that is already paired keeps ringing
  // until the new code is actually used.
  async #phoneCode({ id }) {
    const phone = this.#row("SELECT id FROM phones WHERE id = ?", String(id || ""));
    if (!phone) return no(404, "not_found");
    const code = randomCode(8);
    const expires = this.now() + LIMITS.pairMinutes * MINUTE;
    await this.#lobby.putCode(await sha256Hex("edith-pair-v1:" + code), this.#fact("code"), phone.id, expires);
    this.sql.exec("UPDATE phones SET code_expires = ? WHERE id = ?", expires, phone.id);
    return yes({ phone: phone.id, code: dashed(code, 4), expires });
  }

  // Called once the lobby has taken a code, so it can't be used twice.
  async pair({ phone: id, push, app, health, model }) {
    const phone = this.exists && this.#row("SELECT * FROM phones WHERE id = ?", id);
    if (!phone) return no(410, "code_used");
    const old = this.#tag(phone);
    const secret = randomSecret();
    const now = this.now();
    this.sql.exec(
      `UPDATE phones SET hash = ?, push = ?, topic = NULL, app = ?, health = ?, code_expires = NULL, paired = ?, seen = ? WHERE id = ?`,
      await sha256Hex(secret), String(push || "").slice(0, 4096) || null, Number(app) || null,
      this.#healthText(health, model), now, now, id,
    );
    // Whatever was paired as this phone before stops here.
    if (phone.topic) this.#setFact(`old:${phone.topic}`, id);
    try {
      if (phone.topic) await this.#hub.blockTopic(phone.topic);
      else await this.#hub.kick(old);
    } catch (e) {
      console.error("couldn't close the old line", e.message);
    }
    this.#tellSenders({ type: "family", paired: id });
    return yes({
      key: `${this.#fact("code")}.${id}.${secret}`, name: phone.name,
      family: this.#fact("name"), lang: this.#fact("lang"),
    });
  }

  #healthText(health, model) {
    if (!health || typeof health !== "object") return null;
    const flags = {};
    for (const key of ["notifications", "fullscreen", "dnd", "battery", "alarms", "updates"]) {
      if (typeof health[key] === "boolean") flags[key] = health[key];
    }
    if (model) flags.model = String(model).slice(0, 40);
    return JSON.stringify(flags);
  }

  async #phone(id, secret) {
    const phone = this.exists && this.#row("SELECT * FROM phones WHERE id = ?", id);
    return phone?.hash && sameHex(phone.hash, await sha256Hex(secret)) ? phone : null;
  }

  async phoneAllowed({ id, secret }) {
    const phone = await this.#phone(id, secret);
    if (!phone) return no(410, "removed");
    this.sql.exec("UPDATE phones SET seen = ? WHERE id = ?", this.now(), id);
    return yes({ missed: this.#missed(phone) });
  }

  // What was sent while this phone's line was down. A line can be dead for a while before
  // anyone notices, so "sent" proves nothing; only the phone's own word does. It ignores
  // anything it already has.
  #missed(phone) {
    const now = this.now();
    return this.#rows(
      `SELECT a.*, d.attempt AS attempt, d.sent AS sent FROM alerts a JOIN deliveries d ON d.alert = a.id AND d.phone = ?
       WHERE a.at > ? AND d.dismissed IS NULL AND (d.received IS NULL OR a.stopped IS NOT NULL) ORDER BY a.at`, phone.id, now - 60 * MINUTE,
    )
      .filter((a) => now - (a.stopped || a.sent) < PUSH_SECONDS[a.stopped ? "stop" : a.kind] * 1000)
      .map((a) => ({ tag: this.#tag(phone), data: { ...this.#payload(a, phone, a.attempt), sent_at: String(a.stopped || a.sent) } }));
  }

  async phoneHello({ id, secret }, { push, app, health, model }) {
    const phone = await this.#phone(id, secret);
    if (!phone) return no(410, "removed");
    this.sql.exec(
      "UPDATE phones SET push = COALESCE(?, push), app = COALESCE(?, app), health = COALESCE(?, health), seen = ? WHERE id = ?",
      String(push || "").slice(0, 4096) || null, Number(app) || null, this.#healthText(health, model), this.now(), id,
    );
    this.#tellSenders({ type: "family" });
    return yes({ name: phone.name, family: this.#fact("name"), lang: this.#fact("lang") });
  }

  async phoneLeaves({ id, secret }) {
    if (!(await this.#phone(id, secret))) return no(410, "removed");
    // Unpairing on the phone keeps its place in the list, so the owner sees it needs pairing.
    this.sql.exec("UPDATE phones SET hash = NULL, push = NULL, health = NULL WHERE id = ?", id);
    this.#tellSenders({ type: "family" });
    return yes();
  }

  #renamePhone({ id, name }) {
    const clean = cleanName(name);
    if (!clean) return no(400, "name_needed");
    const key = normalizeName(clean);
    if (this.#row("SELECT id FROM phones WHERE name_key = ? AND id <> ?", key, String(id))) return no(409, "phone_name_taken");
    this.sql.exec("UPDATE phones SET name = ?, name_key = ? WHERE id = ?", clean, key, String(id));
    this.#tellSenders({ type: "family" });
    return yes();
  }

  async #removePhone({ id }) {
    const phone = this.#row("SELECT * FROM phones WHERE id = ?", String(id || ""));
    if (!phone) return yes();
    // Gone from here first: from this line on nothing can be sent to it, even if closing
    // its connection fails.
    this.sql.exec("DELETE FROM phones WHERE id = ?", phone.id);
    if (phone.topic) this.#setFact(`old:${phone.topic}`, "removed");
    await this.#cutOff(phone);
    this.#tellSenders({ type: "family" });
    return yes();
  }

  async #cutOff(phone) {
    try {
      if (phone.topic) await this.#hub.blockTopic(phone.topic);
      await this.#hub.kick(phoneTag(this.#fact("code"), phone.id));
      await this.#lobby.dropCodes(this.#fact("code"), phone.id);
    } catch (e) {
      console.error("couldn't close the phone's line", e.message);
    }
  }

  // ---- alerts ----

  async #send(who, input) {
    // There used to be a second, more serious kind. A page still open from then may ask for it.
    const kind = input.kind === "emergency" ? "call" : KINDS.includes(input.kind) ? input.kind : null;
    if (!kind) return no(400, "bad_request");
    const message = String(input.message ?? "").trim();
    if ([...message].length > LIMITS.message) return no(400, "message_long");
    const wanted = Array.isArray(input.phones) ? new Set(input.phones.map(String)) : null;
    const phones = this.#rows("SELECT * FROM phones ORDER BY created")
      .filter((p) => (p.hash || p.topic) && (!wanted || wanted.has(p.id)));
    if (!phones.length) return no(400, "no_phones");
    const voice = UUID.test(input.voice || "") ? input.voice : null;
    // The sender's page picks the id, so that when a reply gets lost and it asks again,
    // the family rings once and not twice.
    const id = UUID.test(input.id || "") ? input.id : crypto.randomUUID();
    if (this.#row("SELECT id FROM alerts WHERE id = ?", id)) return this.#oneAlert({ id });
    return this.#sound({ id, kind, message, voice, phones, sender: who.name, senderId: who.id });
  }

  // Sends first and keeps records second. If this family's storage is full or broken the
  // alert still goes out; it just won't be in the history.
  async #sound({ id = crypto.randomUUID(), kind, message, voice, phones, sender, senderId }) {
    const alert = {
      id, kind, message, sender, sender_id: senderId, voice,
      at: this.now(), stopped: null, stopped_by: null,
    };
    const rows = phones.map((p) => ({
      alert: alert.id, phone: p.id, name: p.name, confirms: p.hash ? 1 : 0, attempt: 1, sent: alert.at,
      direct: null, push: null, received: null, ringing: null, dismissed: null, reply: null, replied: null, problem: null,
    }));
    this.#keep(() => {
      this.sql.exec(
        "INSERT INTO alerts VALUES (?, ?, ?, ?, ?, ?, ?, NULL, NULL)",
        alert.id, kind, message, sender, senderId, voice, alert.at,
      );
      for (const r of rows) {
        this.sql.exec(
          "INSERT INTO deliveries (alert, phone, name, confirms, attempt, sent) VALUES (?, ?, ?, ?, ?, ?)",
          r.alert, r.phone, r.name, r.confirms, r.attempt, r.sent,
        );
      }
    });
    await this.#transmit(alert, phones, rows);
    this.#keep(() => this.#forgetOld());
    this.#keep(() => this.#wakeToClean());
    // Read back, not remembered: a quick phone may have answered while Google was still busy.
    return this.#oneAlert(alert);
  }

  #keep(write) {
    try {
      write();
    } catch (e) {
      console.error("alert sent but not recorded", e.message);
    }
  }

  // Both routes start at once and neither waits for, or depends on, the other.
  async #transmit(alert, phones, rows) {
    const record = (phone, column, value) => {
      rows.find((r) => r.phone === phone)[column] = value;
      this.#keep(() => this.sql.exec(
        `UPDATE deliveries SET ${column} = ? WHERE alert = ? AND phone = ?`, value, alert.id, phone,
      ));
    };

    const direct = (async () => {
      let reached = {};
      let failed = false;
      try {
        const items = phones.map((p) => ({ tag: this.#tag(p), data: this.#payload(alert, p, this.#attempt(rows, p)) }));
        reached = await withTimeout(this.#hub.deliver(items), 5000, "direct line");
      } catch (e) {
        failed = true;
        console.error("direct route failed", e.message);
      }
      for (const p of phones) record(p.id, "direct", failed ? "failed" : reached[this.#tag(p)] ? "sent" : "offline");
    })();

    const push = Promise.all(phones.map(async (p) => {
      if (!p.push && !p.topic) return record(p.id, "push", "none");
      try {
        const account = parseServiceAccount(this.env.FCM_SERVICE_ACCOUNT);
        const data = this.#payload(alert, p, this.#attempt(rows, p));
        const seconds = PUSH_SECONDS[alert.stopped ? "stop" : alert.kind];
        const sending = p.hash && p.push
          ? sendToToken(account, p.push, data, fetch, seconds)
          : sendToTopic(account, p.topic, data, fetch, seconds);
        await withTimeout(sending, 8000, "Google push");
        record(p.id, "push", "sent");
      } catch (e) {
        console.error("push route failed", e.message);
        record(p.id, "push", "failed");
        // The phone sends a new push address the next time its app runs.
        if (e.gone) this.#keep(() => this.sql.exec("UPDATE phones SET push = NULL WHERE id = ? AND push = ?", p.id, p.push));
      }
    }));

    const both = Promise.all([direct, push]).then(() => this.#tellSenders({ type: "alert", id: alert.id }));
    this.ctx.waitUntil(both);
    // Answer the sender as soon as the picture is clear, even if Google is slow.
    await Promise.race([both, direct.then(() => new Promise((r) => { setTimeout(r, 2500); }))]);
  }

  #attempt(rows, phone) {
    return rows.find((r) => r.phone === phone.id).attempt;
  }

  // Every value is a string: Google rejects anything else, and reserved names like "from".
  #payload(alert, phone, attempt) {
    const type = alert.stopped ? "stop" : "alert";
    const base = { type, id: alert.id, sender: alert.stopped ? alert.stopped_by || alert.sender : alert.sender, sent_at: String(this.now()) };
    if (!phone.hash) {
      // The first app knows one kind of alarm and ignores repeats of an id, so the words
      // carry the level and a retry gets a new id.
      return {
        ...base,
        id: attempt > 1 && type === "alert" ? this.#aliasFor(alert.id, attempt) : alert.id,
        message: type === "alert" ? legacyText(alert.kind, alert.message, this.#fact("lang")) : "",
        ...(alert.voice && type === "alert" ? { voice: "1" } : {}),
      };
    }
    return {
      ...base, v: "2", kind: alert.kind, message: alert.message, attempt: String(attempt),
      ...(alert.voice ? { voice: "1" } : {}),
    };
  }

  // Both routes must carry the same id, or the phone would ring twice.
  #aliasFor(alertId, attempt) {
    const alias = `${alertId.slice(0, -4)}${(parseInt(alertId.slice(-4), 16) ^ attempt).toString(16).padStart(4, "0")}`;
    this.#keep(() => this.sql.exec("INSERT OR IGNORE INTO aliases VALUES (?, ?)", alias, alertId));
    return alias;
  }

  async #retry({ id, phones: wanted }) {
    const alert = this.#row("SELECT * FROM alerts WHERE id = ?", String(id || ""));
    if (!alert) return no(404, "not_found");
    if (alert.stopped) return no(409, "already_stopped");
    const only = Array.isArray(wanted) ? new Set(wanted.map(String)) : null;
    const rows = this.#rows("SELECT * FROM deliveries WHERE alert = ?", alert.id).filter((r) => !only || only.has(r.phone));
    const phones = rows.map((r) => this.#row("SELECT * FROM phones WHERE id = ?", r.phone)).filter((p) => p && (p.hash || p.topic));
    if (!phones.length) return no(400, "no_phones");
    const now = this.now();
    for (const p of phones) {
      this.sql.exec(
        `UPDATE deliveries SET attempt = attempt + 1, sent = ?, confirms = ?, direct = NULL, push = NULL, received = NULL,
         ringing = NULL, dismissed = NULL, reply = NULL, replied = NULL, problem = NULL WHERE alert = ? AND phone = ?`,
        now, p.hash ? 1 : 0, alert.id, p.id,
      );
    }
    await this.#transmit(alert, phones, this.#rows("SELECT * FROM deliveries WHERE alert = ?", alert.id));
    return this.#oneAlert(alert);
  }

  async #stop(who, { id }) {
    const alert = this.#row("SELECT * FROM alerts WHERE id = ?", String(id || ""));
    if (!alert) return no(404, "not_found");
    if (!alert.stopped) {
      alert.stopped = this.now();
      alert.stopped_by = who.name;
      this.sql.exec("UPDATE alerts SET stopped = ?, stopped_by = ? WHERE id = ?", alert.stopped, who.name, alert.id);
    }
    const rows = this.#rows("SELECT * FROM deliveries WHERE alert = ?", alert.id);
    const phones = rows.map((r) => this.#row("SELECT * FROM phones WHERE id = ?", r.phone)).filter(Boolean);
    await this.#transmit(alert, phones, rows);
    return this.#oneAlert(alert);
  }

  // What a phone says it did. `at` is worked out from how long ago the phone says it was,
  // because phone clocks are often wrong and reports can be queued while offline.
  async phoneEvents(phoneId, events) {
    if (!this.exists || !this.#row("SELECT id FROM phones WHERE id = ?", phoneId)) return no(410, "removed");
    const changed = new Set();
    const now = this.now();
    this.sql.exec("UPDATE phones SET seen = ? WHERE id = ?", now, phoneId);
    for (const event of events.slice(0, 50)) {
      const { alert, state } = event || {};
      if (!STATES.includes(state)) continue;
      const row = this.#row("SELECT * FROM deliveries WHERE alert = ? AND phone = ?", String(alert), phoneId);
      if (!row || Number(event.attempt || 1) > row.attempt) continue;
      const at = now - Math.min(Math.max(Number(event.ago) || 0, 0), DAY);
      if (state === "replied") {
        if (!REPLIES.includes(event.reply)) continue;
        this.sql.exec("UPDATE deliveries SET reply = ?, replied = ? WHERE alert = ? AND phone = ?", event.reply, at, alert, phoneId);
      } else if (state === "problem") {
        this.sql.exec("UPDATE deliveries SET problem = ? WHERE alert = ? AND phone = ?", String(event.problem || "unknown").slice(0, 40), alert, phoneId);
      } else {
        this.sql.exec(`UPDATE deliveries SET ${state} = COALESCE(${state}, ?) WHERE alert = ? AND phone = ?`, at, alert, phoneId);
      }
      // Anything a phone says about an alert proves that it got it.
      this.sql.exec("UPDATE deliveries SET received = COALESCE(received, ?) WHERE alert = ? AND phone = ?", at, alert, phoneId);
      changed.add(String(alert));
    }
    for (const id of changed) this.#tellSenders({ type: "alert", id });
    return yes();
  }

  async phoneReports({ id, secret }, events) {
    if (!(await this.#phone(id, secret))) return no(410, "removed");
    return this.phoneEvents(id, Array.isArray(events) ? events : []);
  }

  #deliveries(alertId, fallback = []) {
    const rows = this.#rows("SELECT * FROM deliveries WHERE alert = ? ORDER BY rowid", alertId);
    return rows.length ? rows : fallback;
  }

  #alertView(alert, deliveries = this.#deliveries(alert.id)) {
    return {
      id: alert.id, kind: alert.kind, message: alert.message, voice: !!alert.voice, at: alert.at,
      sender: alert.sender, senderId: alert.sender_id, stopped: alert.stopped, stoppedBy: alert.stopped_by,
      phones: deliveries.map((d) => ({
        id: d.phone, name: d.name, confirms: !!d.confirms, attempt: d.attempt, sent: d.sent,
        direct: d.direct, push: d.push, received: d.received, ringing: d.ringing, dismissed: d.dismissed,
        reply: d.reply, replied: d.replied, problem: d.problem,
      })),
    };
  }

  #oneAlert({ id }) {
    const alert = this.#row("SELECT * FROM alerts WHERE id = ?", String(id || ""));
    return alert ? yes({ now: this.now(), alert: this.#alertView(alert) }) : no(404, "not_found");
  }

  #history({ before }) {
    const from = Number(before) || Number.MAX_SAFE_INTEGER;
    const rows = this.#rows("SELECT * FROM alerts WHERE at < ? ORDER BY at DESC LIMIT 31", from);
    return yes({ now: this.now(), alerts: rows.slice(0, 30).map((a) => this.#alertView(a)), more: rows.length > 30 });
  }

  #forgetOld() {
    const cutoff = this.now() - LIMITS.historyDays * DAY;
    const extra = this.#row("SELECT at FROM alerts ORDER BY at DESC LIMIT 1 OFFSET ?", LIMITS.historyRows)?.at || 0;
    const oldest = Math.max(cutoff, extra);
    if (!this.#row("SELECT id FROM alerts WHERE at <= ? LIMIT 1", oldest)) return;
    this.sql.exec("DELETE FROM deliveries WHERE alert IN (SELECT id FROM alerts WHERE at <= ?)", oldest);
    this.sql.exec("DELETE FROM aliases WHERE alert IN (SELECT id FROM alerts WHERE at <= ?)", oldest);
    this.sql.exec("DELETE FROM alerts WHERE at <= ?", oldest);
  }

  #clearHistory() {
    this.sql.exec("DELETE FROM deliveries");
    this.sql.exec("DELETE FROM aliases");
    this.sql.exec("DELETE FROM alerts");
    this.sql.exec("DELETE FROM voices");
    return yes();
  }

  // ---- live updates to open pages ----

  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname === "/live") {
      const who = await this.#whoIs({ id: url.searchParams.get("id"), secret: request.headers.get("x-session-secret") || "" });
      if (!who) return new Response("signed out", { status: 401 });
      const { 0: client, 1: server } = new WebSocketPair();
      this.ctx.acceptWebSocket(server, ["sender"]);
      server.serializeAttachment({ session: who.session, member: who.id });
      return new Response(null, { status: 101, webSocket: client });
    }

    // A recording is uploaded on its own, straight after it's made, so sending the alert
    // never waits for it.
    if (url.pathname === "/voice" && request.method === "PUT") {
      const who = await this.#whoIs({ id: request.headers.get("x-session-id"), secret: request.headers.get("x-session-secret") || "" });
      if (!who) return Response.json(no(401, "signed_out"), { status: 401 });
      return this.#putVoice(url.searchParams.get("id"), request);
    }

    if (url.pathname === "/voice" && request.method === "GET") return this.#getVoice(url.searchParams, request);

    return new Response("not found", { status: 404 });
  }

  async #putVoice(id, request) {
    const fail = (status, error) => Response.json(no(status, error), { status });
    const mime = (request.headers.get("content-type") || "").split(";")[0].trim();
    if (!UUID.test(id || "") || !/^audio\/[a-z0-9.+-]+$/.test(mime)) return fail(400, "bad_request");
    if (Number(request.headers.get("content-length") || 0) > LIMITS.voiceBytes) return fail(413, "voice_long");
    const data = await request.arrayBuffer();
    if (!data.byteLength) return fail(400, "bad_request");
    if (data.byteLength > LIMITS.voiceBytes) return fail(413, "voice_long");
    this.sql.exec("DELETE FROM voices WHERE expires <= ?", this.now());
    if (this.#count("voices") >= LIMITS.voicesWaiting) return fail(429, "voice_too_many");
    this.sql.exec(
      "INSERT OR REPLACE INTO voices VALUES (?, ?, ?, ?)", id, mime, data, this.now() + LIMITS.voiceMinutes * MINUTE,
    );
    await this.#wakeToClean();
    return Response.json(yes());
  }

  // Whatever has an end date is deleted on time, even if nobody opens the site again.
  async #wakeToClean() {
    const next = Math.min(...[
      this.#row("SELECT MIN(expires) AS at FROM voices").at,
      this.#row("SELECT MIN(expires) AS at FROM links").at,
      this.#row("SELECT MIN(resets) AS at FROM tries").at,
      this.#row("SELECT MIN(at) + ? AS at FROM alerts", LIMITS.historyDays * DAY).at,
    ].filter(Boolean));
    if (next === Infinity) return;
    const at = Date.now() + Math.max(1000, next - this.now());
    const planned = await this.ctx.storage.getAlarm();
    if (planned === null || planned > at) await this.ctx.storage.setAlarm(at);
  }

  async alarm() {
    if (!this.exists) return;
    const now = this.now();
    this.sql.exec("DELETE FROM voices WHERE expires <= ?", now);
    this.sql.exec("DELETE FROM links WHERE expires <= ?", now);
    this.sql.exec("DELETE FROM tries WHERE resets <= ?", now);
    this.#forgetOld();
    await this.#wakeToClean();
  }

  // Only a phone this alert was sent to, that is still in the family, can fetch it.
  async #getVoice(params, request) {
    const gone = new Response("not found", { status: 404 });
    if (!this.exists) return gone;
    const topic = params.get("topic");
    const phone = topic
      ? this.#row("SELECT * FROM phones WHERE topic = ?", topic)
      : await this.#phone(request.headers.get("x-phone-id"), request.headers.get("x-phone-secret") || "");
    if (!phone) return gone;
    const asked = params.get("alert");
    const alert = this.#row(
      "SELECT a.voice FROM alerts a JOIN deliveries d ON d.alert = a.id WHERE a.id = ? AND d.phone = ?",
      this.#row("SELECT alert FROM aliases WHERE id = ?", asked)?.alert || asked, phone.id,
    );
    const voice = alert?.voice && this.#row("SELECT mime, data FROM voices WHERE id = ? AND expires > ?", alert.voice, this.now());
    if (!voice) return gone;
    return new Response(voice.data, { headers: { "content-type": voice.mime, "cache-control": "no-store" } });
  }

  #tellSenders(news) {
    const sockets = this.ctx.getWebSockets("sender");
    if (!sockets.length) return;
    let message = news;
    if (news.type === "alert") {
      const alert = this.#row("SELECT * FROM alerts WHERE id = ?", news.id);
      if (!alert) return;
      message = { type: "alert", now: this.now(), alert: this.#alertView(alert) };
    }
    const text = JSON.stringify(message);
    for (const ws of sockets) {
      try {
        ws.send(text);
      } catch {
        // page closed
      }
    }
  }

  #hangUp(which) {
    for (const ws of this.ctx.getWebSockets("sender")) {
      if (which(ws.deserializeAttachment() || {})) ws.close(4001, "signed out");
    }
  }

  webSocketMessage() {}

  webSocketClose(ws, code) {
    try {
      ws.close(code === 1005 || code === 1006 ? 1000 : code, "bye");
    } catch {
      // already closed
    }
  }

  webSocketError() {}

  // ---- the family that existed before there were families ----
  // Its phones were paired with a code made from their name, and its senders shared one
  // password. Both keep working; the first visit swaps the password for a real sign-in.

  #home(code) {
    if (this.exists) return;
    this.#begin(code, "Our family", "en");
    this.#setFact("old_password", "open");
  }

  async oldPassword({ code, password, ip }) {
    const expected = this.env.SEND_PASSWORD || "";
    if (expected.length < 8) return no(500, "No sender protection set. Run: npx wrangler secret put SEND_PASSWORD");
    if (this.exists && this.#fact("old_password") !== "open") return no(401, "Reload the page to sign in.", { auth: "password" });
    if (!password) return no(401, "password needed", { auth: "password" });
    this.#home(code);
    const right = await this.#guess("old", { ip }, async () => sameHex(await sha256Hex(password), await sha256Hex(expected)));
    if (!right) return no(401, "wrong password", { auth: "password" });
    if (right.ok === false) return no(429, `Too many wrong passwords. Try again in ${Math.ceil(right.wait / 60)} min.`);
    return yes();
  }

  async #oldPhone(name) {
    const clean = cleanName(name);
    if (!clean) return null;
    const key = normalizeName(clean);
    const topic = await topicForCode(await codeForName(this.env.CODE_SECRET, clean));
    const found = this.#row("SELECT * FROM phones WHERE name_key = ? OR topic = ?", key, topic);
    if (found) return found;
    // This name's code has been retired: the phone was removed, or moved to the new app.
    const since = this.#fact(`old:${topic}`);
    if (since) return this.#row("SELECT * FROM phones WHERE id = ?", since) || null;
    if (this.#count("phones") >= LIMITS.phones) return null;
    this.sql.exec(
      "INSERT INTO phones (id, name, name_key, topic, created) VALUES (?, ?, ?, ?, ?)",
      randomCode(8), clean, key, topic, this.now(),
    );
    try {
      await this.#hub.allowTopic(topic);
    } catch (e) {
      console.error("couldn't mark the phone as known", e.message);
    }
    return this.#row("SELECT * FROM phones WHERE name_key = ?", key);
  }

  // oldPassword() has already said yes.
  async oldSenderJoins({ sender, phones, device }) {
    // The first site kept its list in the browser as [{ name, on }].
    const names = (Array.isArray(phones) ? phones : []).map((p) => (typeof p === "string" ? p : p?.name)).filter((n) => typeof n === "string");
    for (const name of names.slice(0, LIMITS.phones)) await this.#oldPhone(name);
    const name = cleanName(sender) || "Sender";
    const member = this.#row("SELECT id FROM members WHERE name_key = ?", normalizeName(name));
    const id = member ? member.id : this.#addMember(name);
    this.#tellSenders({ type: "family" });
    return yes(await this.#signedIn(id, device));
  }

  // Until someone says "I run this", nobody can manage phones.
  async #claimOwner(who, { password }) {
    if (this.#row("SELECT id FROM members WHERE owner = 1")) return no(409, "has_owner");
    const weak = passwordProblem(password);
    if (weak) return no(400, weak);
    await this.#setPassword(who.id, password);
    if (this.#row("SELECT id FROM members WHERE owner = 1")) return no(409, "has_owner");
    this.sql.exec("UPDATE members SET owner = 1 WHERE id = ?", who.id);
    this.#tellSenders({ type: "family" });
    return yes({ recovery: await this.#newRecovery() });
  }

  #closeOldPassword() {
    this.#setFact("old_password", "closed");
    return yes();
  }

  // The previous page, still open in a browser somewhere.
  async oldSend({ type, names, message, sender, voice }) {
    const asked = new Map(); // phone id -> the name the page knows it by
    const phones = [];
    const failed = [];
    for (const name of names) {
      const phone = await this.#oldPhone(name);
      if (!phone || !(phone.hash || phone.topic)) failed.push({ name, error: "This phone was removed. Reload the page." });
      else if (!asked.has(phone.id)) {
        asked.set(phone.id, name);
        phones.push(phone);
      }
    }
    if (!phones.length) return { sent: [], failed, online: [] };

    let alert;
    if (type === "stop") {
      // Stop whatever these phones are ringing for.
      const now = this.now();
      alert = { id: crypto.randomUUID(), kind: "call", message: "", sender, at: now, stopped: now, stopped_by: sender };
      const rows = phones.map((p) => ({ phone: p.id, attempt: 1 }));
      await this.#transmit(alert, phones, rows);
      return this.#oldResult(asked, rows, failed);
    }
    let voiceId = null;
    if (voice) {
      voiceId = crypto.randomUUID();
      const saved = await this.#putVoice(voiceId, new Request("https://family/voice", {
        method: "PUT", headers: { "content-type": voice.mime },
        body: Uint8Array.from(atob(voice.b64), (c) => c.charCodeAt(0)),
      }));
      if (!saved.ok) voiceId = null;
    }
    // The previous page's alerts are ordinary alerts here.
    const result = await this.#sound({ kind: "call", message, voice: voiceId, phones, sender, senderId: null });
    return this.#oldResult(asked, result.alert.phones.map((d) => ({ ...d, phone: d.id })), failed);
  }

  #oldResult(asked, rows, failed) {
    const sent = [];
    const online = [];
    for (const [id, name] of asked) {
      const row = rows.find((r) => r.phone === id);
      if (row.direct === "sent") online.push(name);
      if (row.direct === "sent" || row.push === "sent" || row.push === null) sent.push(name);
      else failed.push({ name, error: "Couldn't reach this phone on either route." });
    }
    return { sent, failed, online };
  }
}

export function pairingCode(typed) {
  const code = normalizeCode(typed);
  return code.length === 8 && [...code].every((c) => ALPHABET.includes(c)) ? code : null;
}
