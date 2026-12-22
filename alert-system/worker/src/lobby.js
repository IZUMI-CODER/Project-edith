import { DurableObject } from "cloudflare:workers";
import { clock } from "./clock.js";

// One object for everything that happens before we know which family someone belongs to:
// which family a pairing code is for, and how often one connection may try things.
export class Lobby extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.now = clock(env);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS codes (
      hash TEXT PRIMARY KEY, family TEXT NOT NULL, phone TEXT NOT NULL, expires INTEGER NOT NULL)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS tries (
      key TEXT PRIMARY KEY, n INTEGER NOT NULL, resets INTEGER NOT NULL)`);
  }

  // Counts one try. Returns 0 if allowed, or the seconds to wait.
  hit(key, limit, windowMs) {
    const now = this.now();
    const row = this.sql.exec("SELECT n, resets FROM tries WHERE key = ?", key).toArray()[0];
    if (!row || row.resets <= now) {
      this.sql.exec("DELETE FROM tries WHERE resets <= ?", now);
      this.sql.exec("INSERT OR REPLACE INTO tries VALUES (?, 1, ?)", key, now + windowMs);
      this.ctx.waitUntil(this.#wakeToClean());
      return 0;
    }
    if (row.n >= limit) return Math.ceil((row.resets - now) / 1000);
    this.sql.exec("UPDATE tries SET n = n + 1 WHERE key = ?", key);
    return 0;
  }

  putCode(hash, family, phone, expires) {
    this.sql.exec("DELETE FROM codes WHERE expires <= ? OR (family = ? AND phone = ?)", this.now(), family, phone);
    this.sql.exec("INSERT INTO codes VALUES (?, ?, ?, ?)", hash, family, phone, expires);
    this.ctx.waitUntil(this.#wakeToClean());
  }

  // Nothing here outlives its end date, even if nobody comes back.
  async #wakeToClean() {
    const next = this.sql.exec("SELECT MIN(at) AS at FROM (SELECT MIN(resets) AS at FROM tries UNION ALL SELECT MIN(expires) FROM codes)").one().at;
    if (!next) return;
    const at = Date.now() + Math.max(1000, next - this.now());
    const planned = await this.ctx.storage.getAlarm();
    if (planned === null || planned > at) await this.ctx.storage.setAlarm(at);
  }

  async alarm() {
    this.sql.exec("DELETE FROM tries WHERE resets <= ?", this.now());
    this.sql.exec("DELETE FROM codes WHERE expires <= ?", this.now());
    await this.#wakeToClean();
  }

  // Single use: whoever gets the code here is the only one who ever will.
  takeCode(hash) {
    const row = this.sql.exec("DELETE FROM codes WHERE hash = ? RETURNING family, phone, expires", hash).toArray()[0];
    return row && row.expires > this.now() ? { family: row.family, phone: row.phone } : null;
  }

  dropCodes(family, phone) {
    this.sql.exec("DELETE FROM codes WHERE family = ? AND (phone = ? OR ? IS NULL)", family, phone, phone);
  }
}
