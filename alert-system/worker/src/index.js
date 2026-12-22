import { isAlertId, isTopic } from "./hub.js";
import { LIMITS, formProblem, pairingCode } from "./family.js";
import { hex, hmac, homeFamilyCode, newFamilyCode, readFamilyCode, sha256Hex, splitToken } from "./secrets.js";

export { AlertHub } from "./hub.js";
export { Family } from "./family.js";
export { Lobby } from "./lobby.js";

const SESSION = "__Host-edith";
const KNOWN = "__Host-edith-known";
const COOKIE = `Path=/; Max-Age=${LIMITS.sessionDays * 24 * 3600}; HttpOnly; Secure; SameSite=Strict`;
const MINUTE = 60_000;

class HttpError extends Error {
  constructor(status, code, extra = {}) {
    super(code);
    this.status = status;
    this.extra = extra;
  }
}

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...headers },
  });
}

// Family code answers come back as { ok, status, error, ... }; pass them straight on.
function answer(result, cookies = []) {
  const { ok, status, session, known, ...body } = result;
  const response = json(body, ok ? 200 : status);
  for (const [name, value] of [[SESSION, session], [KNOWN, known], ...cookies]) {
    if (value) response.headers.append("set-cookie", `${name}=${value}; ${COOKIE}`);
    if (value === "") response.headers.append("set-cookie", `${name}=; ${COOKIE}; Max-Age=0`); // the last Max-Age counts
  }
  return response;
}

function secret(env) {
  if (!env.CODE_SECRET || env.CODE_SECRET.length < 16) {
    console.error("CODE_SECRET is not set (needs 16+ random characters)");
    throw new HttpError(500, "not_set_up");
  }
  return env.CODE_SECRET;
}

const familyOf = (env, code) => env.FAMILY.get(env.FAMILY.idFromName(code));
const lobby = (env) => env.LOBBY.get(env.LOBBY.idFromName("lobby"));
const hub = (env) => env.HUB.get(env.HUB.idFromName("hub"));

function cookie(request, name) {
  const found = (request.headers.get("cookie") || "").split(/;\s*/).find((c) => c.startsWith(`${name}=`));
  return splitToken(found?.slice(name.length + 1));
}

// A native app has no cookies; it can send the same token as a bearer.
function bearer(request) {
  return splitToken((request.headers.get("authorization") || "").replace(/^Bearer /, ""));
}

function sameOrigin(request) {
  const origin = request.headers.get("origin");
  return !origin || origin === new URL(request.url).origin;
}

async function readJson(request) {
  // JSON-only bodies force a CORS preflight, which this Worker never approves, so other
  // sites can't make a signed-in sender's browser fire alerts.
  if (!(request.headers.get("content-type") || "").includes("application/json")) throw new HttpError(415, "bad_request");
  if (!sameOrigin(request)) throw new HttpError(403, "bad_request");
  try {
    const body = await request.json();
    return body && typeof body === "object" ? body : {};
  } catch {
    throw new HttpError(400, "bad_request");
  }
}

// The connection's address, scrambled so it is useless to anyone who sees it. A home's
// IPv6 devices share their first half, so that half counts as one connection.
async function connection(request, env) {
  const ip = request.headers.get("cf-connecting-ip") || "local";
  const part = ip.includes(":") ? ip.split(":").slice(0, 4).join(":") : ip;
  return hex(await hmac(secret(env), "edith-ip-v1:" + part)).slice(0, 20);
}

async function limit(request, env, what, tries, minutes) {
  const wait = await lobby(env).hit(`${what}:${await connection(request, env)}`, tries, minutes * MINUTE);
  if (wait) throw new HttpError(429, "too_many_tries", { wait });
}

// "Safari on iPhone", so people can recognise their devices in the list.
function deviceLabel(request) {
  const ua = request.headers.get("user-agent") || "";
  const on = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android"
    : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "";
  const by = /Edg\//.test(ua) ? "Edge" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /Firefox|FxiOS/.test(ua) ? "Firefox"
    : /Chrome|CriOS/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "";
  return [by, on].filter(Boolean).join(", ") || "Unknown device";
}

// ---- requests from people ----

// Things you can do before you're signed in.
const PUBLIC = {
  async "POST /families"(request, env) {
    const body = await readJson(request);
    const wrong = formProblem(body);
    if (wrong) throw new HttpError(400, wrong);
    await limit(request, env, "new-family", 5, 24 * 60);
    const code = await newFamilyCode(secret(env));
    return answer(await familyOf(env, code).create({
      code, name: body.family, member: body.name, password: body.password, lang: body.lang, device: deviceLabel(request),
    }));
  },

  async "POST /sign-in"(request, env) {
    const body = await readJson(request);
    const code = await readFamilyCode(secret(env), body.family);
    if (!code) {
      await limit(request, env, "family-code", 20, 15);
      throw new HttpError(401, "wrong_sign_in");
    }
    const known = cookie(request, KNOWN);
    return answer(await familyOf(env, code).signIn({
      name: body.name, password: body.password, device: deviceLabel(request),
      ip: await connection(request, env), known: known?.family === code ? known : null,
    }));
  },

  async "POST /recover"(request, env) {
    const body = await readJson(request);
    const code = await readFamilyCode(secret(env), body.family);
    if (!code) {
      await limit(request, env, "family-code", 20, 15);
      throw new HttpError(401, "wrong_recovery");
    }
    const known = cookie(request, KNOWN);
    return answer(await familyOf(env, code).recover({
      recovery: body.recovery, password: body.password, device: deviceLabel(request),
      ip: await connection(request, env), known: known?.family === code ? known : null,
    }));
  },

  async "POST /link"(request, env) {
    const { token } = await readJson(request);
    const link = splitToken(token);
    if (!link || !(await readFamilyCode(secret(env), link.family))) throw new HttpError(410, "link_used");
    return answer(await familyOf(env, link.family).lookAtLink(link));
  },

  async "POST /join"(request, env) {
    const { token, name } = await readJson(request);
    const link = splitToken(token);
    if (!link || !(await readFamilyCode(secret(env), link.family))) throw new HttpError(410, "link_used");
    return answer(await familyOf(env, link.family).useLink({ ...link, name, device: deviceLabel(request) }));
  },

  // A browser that was signed in with the old shared password.
  async "POST /old-sign-in"(request, env) {
    const body = await readJson(request);
    const code = await homeFamilyCode(secret(env));
    const home = familyOf(env, code);
    const allowed = await home.oldPassword({ code, password: String(body.password || ""), ip: await connection(request, env) });
    if (!allowed.ok) return json({ error: allowed.status === 429 ? "too_many_tries" : "signed_out" }, allowed.status);
    return answer(await home.oldSenderJoins({ sender: body.sender, phones: body.phones, device: deviceLabel(request) }));
  },
};

// Things a signed-in person can do, and the Family action each one runs.
const MEMBER = [
  ["GET", /^\/me$/, "me"],
  ["PUT", /^\/me\/prefs$/, "setPrefs"],
  ["PUT", /^\/me\/password$/, "setPassword"],
  ["DELETE", /^\/me\/session$/, "signOut"],
  ["DELETE", /^\/devices\/(?<id>\w+)$/, "signOutDevice"],
  ["POST", /^\/links$/, "newLink"],
  ["POST", /^\/owner$/, "claimOwner"],
  ["POST", /^\/alerts$/, "send"],
  ["GET", /^\/alerts$/, "history"],
  ["DELETE", /^\/alerts$/, "clearHistory"],
  ["GET", /^\/alerts\/(?<id>[\w-]+)$/, "alert"],
  ["POST", /^\/alerts\/(?<id>[\w-]+)\/retry$/, "retry"],
  ["POST", /^\/alerts\/(?<id>[\w-]+)\/stop$/, "stop"],
  ["POST", /^\/phones$/, "addPhone"],
  ["PATCH", /^\/phones\/(?<id>\w+)$/, "renamePhone"],
  ["DELETE", /^\/phones\/(?<id>\w+)$/, "removePhone"],
  ["POST", /^\/phones\/(?<id>\w+)\/code$/, "phoneCode"],
  ["PATCH", /^\/members\/(?<id>\w+)$/, "changeMember"],
  ["DELETE", /^\/members\/(?<id>\w+)$/, "removeMember"],
  ["PATCH", /^\/family$/, "renameFamily"],
  ["DELETE", /^\/family$/, "deleteFamily"],
  ["POST", /^\/family\/recovery$/, "newRecovery"],
  ["DELETE", /^\/family\/old-password$/, "closeOldPassword"],
];

async function people(request, env, path) {
  const open = PUBLIC[`${request.method} ${path}`];
  if (open) return open(request, env);

  const session = cookie(request, SESSION) || bearer(request);
  if (!session || !(await readFamilyCode(secret(env), session.family))) throw new HttpError(401, "signed_out");
  const family = familyOf(env, session.family);

  if (path === "/live" && request.headers.get("upgrade") === "websocket") {
    // WebSockets aren't covered by the browser's cross-site rules, so check it ourselves.
    if (!sameOrigin(request)) throw new HttpError(403, "bad_request");
    const headers = new Headers({ upgrade: "websocket", "x-session-secret": session.secret });
    return family.fetch(new Request(`https://family/live?id=${session.id}`, { headers }));
  }

  const upload = request.method === "PUT" && path.match(/^\/voice\/([0-9a-f-]{36})$/);
  if (upload) {
    if (!sameOrigin(request)) throw new HttpError(403, "bad_request");
    const headers = new Headers({
      "content-type": request.headers.get("content-type") || "",
      "content-length": request.headers.get("content-length") || "",
      "x-session-id": session.id, "x-session-secret": session.secret,
    });
    return family.fetch(new Request(`https://family/voice?id=${upload[1]}`, { method: "PUT", headers, body: request.body }));
  }

  for (const [method, pattern, action] of MEMBER) {
    const match = method === request.method && path.match(pattern);
    if (!match) continue;
    const input = method === "GET" ? Object.fromEntries(new URL(request.url).searchParams) : await readJson(request);
    const result = await family.act(session, action, { ...input, ...match.groups });
    // Renew the sign-in on every visit, so it only runs out after 400 days unused.
    const renew = action === "me" && result.ok && cookie(request, SESSION)
      ? [[SESSION, `${session.family}.${session.id}.${session.secret}`]] : [];
    return answer(result, renew);
  }
  throw new HttpError(404, "not_found");
}

// ---- requests from phones ----

async function phones(request, env, path) {
  if (request.method === "POST" && path === "/phone/pair") {
    const body = await readJson(request);
    await limit(request, env, "pair", 20, 15);
    const code = pairingCode(body.code);
    const found = code && await lobby(env).takeCode(await sha256Hex("edith-pair-v1:" + code));
    if (!found) throw new HttpError(410, "code_used");
    return answer(await familyOf(env, found.family).pair({ ...body, phone: found.phone }));
  }

  const key = bearer(request);
  if (!key || !(await readFamilyCode(secret(env), key.family))) throw new HttpError(401, "phone_key_needed");
  const family = familyOf(env, key.family);

  if (request.method === "GET" && path === "/phone/listen") {
    if (request.headers.get("upgrade") !== "websocket") throw new HttpError(426, "bad_request");
    const allowed = await family.phoneAllowed(key);
    if (!allowed.ok) return answer(allowed);
    const line = await hub(env).fetch(new Request(`https://hub/phone?family=${key.family}&phone=${key.id}`, request));
    if (allowed.missed.length) await hub(env).deliver(allowed.missed).catch((e) => console.error("missed alerts", e.message));
    return line;
  }
  if (request.method === "GET" && path.startsWith("/phone/voice/")) {
    const id = path.slice("/phone/voice/".length);
    if (!isAlertId(id)) throw new HttpError(400, "bad_request");
    const headers = { "x-phone-id": key.id, "x-phone-secret": key.secret };
    return family.fetch(new Request(`https://family/voice?alert=${id}`, { headers }));
  }
  if (request.method === "POST" && path === "/phone/hello") return answer(await family.phoneHello(key, await readJson(request)));
  if (request.method === "POST" && path === "/phone/events") {
    return answer(await family.phoneReports(key, (await readJson(request)).events));
  }
  if (request.method === "DELETE" && path === "/phone") return answer(await family.phoneLeaves(key));
  throw new HttpError(404, "not_found");
}

// ---- what phones on the first app, and pages still open from before, rely on ----

async function original(request, env, path) {
  const url = new URL(request.url);
  const topic = url.searchParams.get("topic") || "";

  if (path === "/api/listen") {
    if (request.headers.get("upgrade") !== "websocket") return new Response("expected a WebSocket", { status: 426 });
    if (!isTopic(topic)) return new Response("bad topic", { status: 400 });
    return hub(env).fetch(new Request(`https://hub/listen?topic=${topic}`, request));
  }
  if (path.startsWith("/api/voice/") && request.method === "GET") {
    const id = path.slice("/api/voice/".length);
    if (!isAlertId(id) || !isTopic(topic)) return new Response("bad request", { status: 400 });
    return familyOf(env, await homeFamilyCode(secret(env))).fetch(`https://family/voice?alert=${id}&topic=${topic}`);
  }

  if (!["/api/me", "/api/send", "/api/code"].includes(path)) throw new HttpError(404, "not_found");
  const code = await homeFamilyCode(secret(env));
  const home = familyOf(env, code);
  const allowed = await home.oldPassword({
    code, password: request.headers.get("x-edith-password") || "", ip: await connection(request, env),
  });
  if (!allowed.ok) return json({ error: allowed.error, ...(allowed.auth && { auth: allowed.auth }) }, allowed.status);
  const sender = (request.headers.get("x-edith-sender") || "").trim().replace(/\s+/g, " ").slice(0, LIMITS.name) || "Sender";

  if (path === "/api/me" && request.method === "GET") return json({ email: sender, auth: "password" });
  if (path === "/api/code") return json({ error: "This page has been replaced. Reload it to add a phone." }, 410);
  if (path === "/api/send" && request.method === "POST") {
    const body = await readJson(request);
    const names = [...new Set((Array.isArray(body.names) ? body.names : []).map((n) => String(n).trim()).filter(Boolean))].slice(0, LIMITS.phones);
    if (!names.length) return json({ error: "pick at least one phone" }, 400);
    const message = String(body.message ?? "").trim().slice(0, LIMITS.message);
    const mime = String(body.voice?.mime || "").split(";")[0].trim();
    const b64 = String(body.voice?.data || "");
    const voice = /^audio\/[a-z0-9.+-]+$/.test(mime) && b64.length * 0.75 <= LIMITS.voiceBytes && /^[A-Za-z0-9+/]+=*$/.test(b64)
      ? { mime, b64 } : null;
    const result = await home.oldSend({ type: body.type === "stop" ? "stop" : "alert", names, message, sender, voice });
    return json(result, result.sent.length ? 200 : 502);
  }
  throw new HttpError(404, "not_found");
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    // Links in messages and QR codes open the same page; it reads the rest of the address.
    if (pathname === "/join" || pathname === "/pair") return env.ASSETS.fetch(new Request(new URL("/", request.url), request));
    if (!pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    try {
      if (!pathname.startsWith("/api/v1/")) return await original(request, env, pathname);
      const path = pathname.slice("/api/v1".length);
      return path === "/phone" || path.startsWith("/phone/") ? await phones(request, env, path) : await people(request, env, path);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message, ...e.extra }, e.status);
      console.error(pathname, e?.stack || e);
      return json({ error: "server_trouble" }, 500);
    }
  },
};
