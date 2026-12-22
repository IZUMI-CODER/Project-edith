// Random values, hashing, and the human-typed codes built from them.

import { ALPHABET, base32, normalizeCode } from "./codes.js";

const enc = new TextEncoder();

export function hex(bytes) {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function b64url(bytes) {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function randomCode(length) {
  return base32(crypto.getRandomValues(new Uint8Array(length)), length);
}

export function randomSecret() {
  return b64url(crypto.getRandomValues(new Uint8Array(32)));
}

export async function sha256Hex(text) {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(text))));
}

export async function hmac(secret, text) {
  const key = await crypto.subtle.importKey(
    "raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(text)));
}

// Equal-length hex digests only, so the time taken says nothing about where they differ.
export function sameHex(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// 100,000 rounds is the most Workers allow. The pepper is a Worker secret, so a copy of
// a family's storage alone isn't enough to start guessing passwords.
export async function hashPassword(password, salt, pepper) {
  const peppered = hex(await hmac(pepper, "edith-password-v1:" + password.normalize("NFKC")));
  const key = await crypto.subtle.importKey("raw", enc.encode(peppered), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: 100_000 }, key, 256,
  );
  return hex(new Uint8Array(bits));
}

// A family code is 8 random characters plus 2 that only this server can work out, so a
// made-up code is turned away without waking any family's storage.
async function familyCheck(secret, body) {
  return base32(await hmac(secret, "edith-family-v1:" + body), 2);
}

export async function newFamilyCode(secret) {
  const body = randomCode(8);
  return body + (await familyCheck(secret, body));
}

// The family that existed before there were families: today's phones and senders.
export async function homeFamilyCode(secret) {
  const body = base32(await hmac(secret, "edith-home-family-v1"), 8);
  return body + (await familyCheck(secret, body));
}

export async function readFamilyCode(secret, typed) {
  const code = normalizeCode(typed);
  if (code.length !== 10 || [...code].some((c) => !ALPHABET.includes(c))) return null;
  return (await familyCheck(secret, code.slice(0, 8))) === code.slice(8) ? code : null;
}

export function dashed(code, group) {
  return code.match(new RegExp(`.{1,${group}}`, "g")).join("-");
}

// Credentials look like family.id.secret, so a request finds its family without a lookup.
export function splitToken(token) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3 || !/^[0-9A-Z]{10}$/.test(parts[0]) || !/^[0-9A-Z]{4,32}$/.test(parts[1])
    || !/^[\w-]{20,64}$/.test(parts[2])) return null;
  return { family: parts[0], id: parts[1], secret: parts[2] };
}
