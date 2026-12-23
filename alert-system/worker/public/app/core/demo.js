// A pretend server with a pretend family, for trying the interfaces. Nothing is sent
// anywhere. The phones behave the way real ones do: one answers, one rings on, one is
// off, and one still has the old app.
import { Refused } from "./api.js";

const FAMILY = {
  en: { family: "Al Rashid", me: "Huda", phones: ["Leila", "Lucy", "Maria", "Rosa", "Anita"] },
  ar: { family: "الراشد", me: "هدى", phones: ["ليلى", "لوسي", "ماريا", "روزا", "أنيتا"] },
};
// What each phone does and after how many seconds.
const SCRIPT = [
  [[0.7, "received"], [1.3, "ringing"], [6, "dismissed"], [6, "reply", "coming"]],
  [[0.9, "received"], [1.6, "ringing"]],
  null, // the old app: can't say anything
  [[0.6, "received"], [1.1, "ringing"], [9, "dismissed"], [9, "reply", "ok"]],
  [], // switched off
];

// Two months of made-up alerts, always the same ones.
function pastRows(phones, lang) {
  const said = lang === "ar" ? ["المطلوب في المطبخ", "أحد عند الباب", ""] : ["Come to the kitchen", "Someone’s at the door", ""];
  const hours = [7, 8, 9, 12, 13, 13, 14, 17, 19, 20, 20, 21];
  let seed = 7;
  const next = (n) => { seed = (seed * 16807) % 2147483647; return seed % n; };
  const rows = [];
  for (let i = 0; i < 140; i++) {
    const at = new Date(Date.now() - next(60) * 86_400_000).setHours(hours[next(12)], next(60), 0, 0);
    if (at > Date.now()) continue;
    const p = phones[[0, 0, 0, 1, 1, 3][next(6)]];
    if (p) rows.push({ alert: `S${i}`, at, message: said[next(3)], stopped: false, phone: p.id, name: p.name, confirms: true, answered: next(12) ? at + 5000 + next(p.id === "P0" ? 25 : 70) * 1000 : null });
  }
  return rows;
}

export function demoApi(lang, { prefs = {}, latency = 180, empty = false } = {}) {
  const names = FAMILY[lang];
  const start = Date.now();
  const phones = empty ? [] : names.phones.map((name, i) => ({
    id: `P${i}`, name, paired: true, old: i === 2, app: i === 2 ? null : 2001, push: i !== 4,
    line: i === 2 ? "open" : i === 4 ? "off" : "live", seen: start - (i === 4 ? 26 * 3600_000 : 60_000), codeExpires: null,
    health: i === 2 ? null : { notifications: true, battery: i !== 3, fullscreen: true, dnd: true, updates: true, model: "ZTE Blade" },
  }));
  let me = { id: "M1", name: names.me, hasPassword: true, prefs, devices: [{ id: "D1", label: "Safari, iPhone", seen: start, current: true }] };
  const alerts = [];
  let tell = () => {};
  const view = (a) => structuredClone(a);
  const change = (alert) => tell({ type: "alert", now: Date.now(), alert: view(alert) });

  function ring(alert, row) {
    const attempt = row.attempt;
    const script = SCRIPT[Number(row.id.slice(1))];
    setTimeout(() => { row.direct = script?.length === 0 ? "offline" : "sent"; row.push = "sent"; change(alert); }, 250);
    for (const [after, what, value] of script || []) {
      setTimeout(() => {
        if (alert.stopped || row.attempt !== attempt) return;
        if (what === "reply") { row.reply = value; row.replied = Date.now(); } else row[what] = Date.now();
        change(alert);
      }, after * 1000);
    }
  }

  const routes = {
    "GET /me": () => ({ now: Date.now(), me, family: { name: names.family, code: "K7QM4-X2P9R", lang, oldPassword: null, hasRecovery: true }, members: [{ id: "M1", name: names.me }, { id: "M2", name: lang === "ar" ? "محمد" : "Mohammed" }], phones: structuredClone(phones), alerts: [] }),
    "PUT /me/prefs": (input) => { me = { ...me, prefs: input.prefs }; return {}; },
    "POST /alerts": (input) => {
      const alert = {
        id: input.id, kind: input.kind, message: input.message, voice: !!input.voice, at: Date.now(), sender: me.name, senderId: me.id, stopped: null, stoppedBy: null,
        phones: phones.filter((p) => input.phones.includes(p.id)).map((p) => ({ id: p.id, name: p.name, confirms: !p.old, attempt: 1, sent: Date.now(), direct: null, push: null, received: null, ringing: null, dismissed: null, reply: null, replied: null, problem: null })),
      };
      alerts.unshift(alert);
      alert.phones.forEach((row) => ring(alert, row));
      return { now: Date.now(), alert: view(alert) };
    },
    "GET /alerts": () => ({ now: Date.now(), alerts: alerts.map(view), more: false }),
    "GET /stats": () => ({ rows: pastRows(phones, lang) }),
    "DELETE /alerts": () => { alerts.length = 0; return {}; },
  };

  return {
    async call(method, path, input) {
      await new Promise((r) => { setTimeout(r, latency); });
      const [route] = path.split("?");
      if (routes[`${method} ${route}`]) return routes[`${method} ${route}`](input);
      const [, id, what] = route.match(/^\/alerts\/([\w-]+)\/?(\w*)$/) || [];
      const alert = alerts.find((a) => a.id === id);
      if (alert && what === "retry") {
        for (const row of alert.phones.filter((p) => !input.phones || input.phones.includes(p.id))) {
          Object.assign(row, { attempt: row.attempt + 1, sent: Date.now(), direct: null, push: null, received: null, ringing: null, dismissed: null, reply: null, replied: null, problem: null });
          ring(alert, row);
        }
      }
      if (alert && what === "stop") Object.assign(alert, { stopped: Date.now(), stoppedBy: me.name });
      if (alert) return { now: Date.now(), alert: view(alert) };
      const phone = phones.find((p) => route.startsWith(`/phones/${p.id}`));
      if (phone && method === "PATCH") { phone.name = input.name; tell({ type: "family" }); return {}; }
      if (phone && method === "DELETE") { phones.splice(phones.indexOf(phone), 1); tell({ type: "family" }); return {}; }
      if (route === "/phones" || route.endsWith("/code")) return { phone: phone?.id || "P9", code: "K7QM-4X2P", expires: Date.now() + 30 * 60_000 };
      throw new Refused(404, "demo_only");
    },
    async putVoice() { await new Promise((r) => { setTimeout(r, 600); }); return {}; },
    listen(onNews, onState) { tell = onNews; onState(true); return () => { tell = () => {}; }; },
  };
}
