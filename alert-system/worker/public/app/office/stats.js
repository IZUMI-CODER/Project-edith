// Stats: how often, how fast, and when.
import { html, useEffect, useState } from "../core/ui.js";
import { readStats } from "../core/stats.js";
import { Choice, Page, Trouble, explain } from "./parts.js";

export function Stats({ s, w, desk }) {
  const [rows, setRows] = useState(null);
  const [lost, setLost] = useState(null);
  const [who, setWho] = useState("all");
  useEffect(() => { desk.api.call("GET", "/stats").then((got) => setRows(got.rows)).catch((e) => setLost(explain(w, e))); }, []);

  const now = desk.now();
  // Maids who have been removed still count, under the name they had.
  const names = new Map(s.phones.map((p) => [p.id, p.name]));
  for (const r of rows || []) if (!names.has(r.phone)) names.set(r.phone, r.name);
  const maids = [...names].filter(([id]) => (rows || []).some((r) => r.phone === id));
  const all = rows && readStats(rows, who === "all" ? null : who, now);
  const long = (ms) => (ms === null ? "–" : ms < 90_000 ? w.t("secs", { n: Math.max(1, Math.round(ms / 1000)) }) : w.t("mins", { n: Math.round(ms / 60_000) }));
  const hour = (h) => w.time(new Date(2026, 0, 1, h));

  return html`<${Page} w=${w} title=${w.t("stats")}>
    <${Trouble} text=${lost} />
    ${!rows && !lost && html`<p role="status">${w.t("loading")}</p>`}
    ${rows && !rows.length && html`<p>${w.t("stats_none")}</p>`}
    ${!!rows?.length && html`
      ${maids.length > 1 && html`<${Choice} name="who" legend=${w.t("stats_who")} value=${who} onPick=${setWho}
        options=${[{ value: "all", label: w.t("everyone") }, ...maids.map(([value, label]) => ({ value, label }))]} />`}
      <p class="big-number"><strong>${all.total}</strong> ${w.t("alerts_total", { n: all.total })}</p>
      <dl class="numbers">
        ${[["stat_today", all.today], ["stat_week", all.week], ["stat_usual", long(all.usual)], ["stat_fastest", long(all.fastest)], ["stat_slowest", long(all.slowest)], ["stat_answered", all.answered === null ? "–" : `${all.answered}%`]]
          .map(([key, value]) => html`<div><dt>${w.t(key)}</dt><dd>${value}</dd></div>`)}</dl>
      ${all.usual === null && html`<p class="hint">${w.t("stats_old_app")}</p>`}
      <${Bars} w=${w} title=${w.t("by_day")} bars=${all.days.map((d) => ({ n: d.n, label: w.day(d.at) }))} ends=${[w.date(all.days[0].at), w.t("stat_today")]} />
      <${Bars} w=${w} title=${w.t("by_hour")} note=${all.busiest !== null && w.t("busiest", { time: hour(all.busiest) })} bars=${all.hours.map((n, h) => ({ n, label: hour(h) }))} ends=${[hour(0), hour(12), hour(23)]} />
      ${who === "all" && maids.length > 1 && html`<section><h2>${w.t("by_maid")}</h2><div class="scroll"><table>
        <thead><tr><th scope="col">${w.t("maid")}</th><th scope="col">${w.t("alerts")}</th><th scope="col">${w.t("stat_usual")}</th><th scope="col">${w.t("stat_answered")}</th></tr></thead>
        <tbody>${maids.map(([id, name]) => [name, readStats(rows, id, now)]).sort((a, b) => b[1].total - a[1].total).map(([name, one]) => html`<tr>
          <th scope="row" dir="auto">${name}</th><td>${one.total}</td><td>${long(one.usual)}</td><td>${one.answered === null ? "–" : `${one.answered}%`}</td></tr>`)}</tbody></table></div></section>`}
      ${all.message && html`<section><h2>${w.t("top_message")}</h2><p><span dir="auto">“${all.message.text}”</span> ${w.t("times", { n: all.message.n })}</p></section>`}
      <p class="hint">${w.t("stats_about")}</p>`}
  <//>`;
}

// One measure, so one color. Point at or touch a bar to read it; the table has them all.
function Bars({ w, title, note, bars, ends }) {
  const [at, setAt] = useState(null);
  const most = Math.max(1, ...bars.map((b) => b.n));
  const point = (e) => { const i = [...e.currentTarget.children].indexOf(e.target.closest("i")); if (i >= 0) setAt(i); };
  const line = at === null ? note || "\u00a0" : `${bars[at].label}${w.comma}${bars[at].n} ${w.t("alerts_word", { n: bars[at].n })}`;
  return html`<section class="chart"><h2>${title}</h2><p class="readout">${line}</p>
    <div class="bars" aria-hidden="true" onPointerMove=${point} onPointerDown=${point} onPointerLeave=${() => setAt(null)}>
      ${bars.map((b, i) => html`<i key=${i} data-on=${at === i}><b style=${{ height: `${(b.n / most) * 100}%`, animationDelay: `${i * 18}ms` }}></b></i>`)}</div>
    <div class="ends" aria-hidden="true">${ends.map((e) => html`<span>${e}</span>`)}</div>
    <details><summary>${w.t("as_table")}</summary><table><tbody>${bars.filter((b) => b.n).map((b) => html`<tr><th scope="row">${b.label}</th><td>${b.n}</td></tr>`)}</tbody></table></details>
  </section>`;
}
