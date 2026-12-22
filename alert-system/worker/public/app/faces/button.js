// The sending screen: a name, a button, and what's happening. One press sends an alert.
import { html, useRef, useState } from "../core/ui.js";
import { MenuLink, MessageBox, NoPhones, Notice, OtherAlert, Quick, Spoken, Voice, restingText, statusText, stoppedText, targetName, useAlert } from "../core/parts.js";
import { Dial } from "./dial.js";

const WAITING = ["sent", "received"];

// What the whole alert is doing. "ring" only if a phone said it's ringing.
export function phaseOf(s, alert) {
  if (s.sending) return "find";
  if (!alert) return "ready";
  if (s.alert.stopped) return "ready";
  const keys = alert.phones.map((p) => p.status.key);
  if (keys.includes("ringing")) return "ring";
  if (keys.some((k) => WAITING.includes(k))) return "find";
  if (alert.trouble.length) return "bad";
  return alert.answered ? "done" : "unsure";
}

// The fun lines follow what has really happened. Bad news is always said plainly.
export function lines(s, w, alert, phase, now) {
  const talk = s.alert?.kind === "test" || s.sending?.kind === "test" ? "plain" : s.prefs.talk;
  const pick = (key, seconds, each) => { const all = w.t(`${talk}_${key}`); return all[Math.max(0, Math.floor(seconds / each)) % all.length]; };
  if (s.sending) return { say: w.t(`${talk}_send`) };
  if (s.alert.stopped) return { say: stoppedText(s, w) };
  const one = alert.phones.length === 1 ? alert.phones[0] : null;
  const name = one ? one.name : w.t("everyone_in");
  const fill = (text) => text.replaceAll("{name}", name);
  const secondsSince = (at) => Math.max(0, Math.round((now - at) / 1000));
  if (phase === "ring") {
    const since = Math.min(...alert.phones.filter((p) => p.status.key === "ringing").map((p) => p.ringing));
    return { say: fill(pick("ring", secondsSince(since), 4)), sub: one ? w.t("ringing_for", { n: secondsSince(since) }) : null };
  }
  if (phase === "find") {
    if (one?.status.key === "received") return { say: fill(w.t(`${talk}_got`)) };
    return { say: fill(pick("find", secondsSince(Math.max(...alert.phones.map((p) => p.sent))), 2)) };
  }
  if (phase === "done") {
    if (one?.status.key === "says_coming") return { say: w.t(`${talk}_done`, { name }), sub: w.t("answered_after", { n: Math.max(1, Math.round((one.replied - one.sent) / 1000)) }) };
    return { say: one ? `${one.name}: ${statusText(w, one)}` : w.t("n_answered", { n: alert.answered }) };
  }
  if (one) return { say: statusText(w, one) };
  return { say: phase === "bad" ? w.t("n_trouble", { n: alert.trouble.length }) : w.t("waiting") };
}

export default function ButtonScreen({ s, w, desk }) {
  const alert = useAlert(s, desk);
  const [place, setPlace] = useState(0);
  const [adding, setAdding] = useState(false);
  const touch = useRef(null);
  const phones = desk.paired();
  const phase = phaseOf(s, alert);

  // One screen for each phone, then one for everybody.
  const targets = phones.map((p) => [p.id]);
  if (phones.length > 1) targets.push(phones.map((p) => p.id));
  const here = Math.min(place, targets.length - 1);
  const resting = !s.sending && !alert;
  const move = (by) => { if (resting) setPlace((here + by + targets.length) % targets.length); };

  if (!phones.length && resting) {
    return html`<main class="one"><${Top} w=${w} /><${Notice} s=${s} w=${w} desk=${desk} /><${NoPhones} s=${s} w=${w} /></main>`;
  }

  const ids = s.sending?.phones || alert?.phones.map((p) => p.id) || targets[here];
  const name = alert && !s.sending ? (alert.phones.length === 1 ? alert.phones[0].name : targetName(s, w, ids)) : targetName(s, w, ids);
  const only = resting && ids.length === 1 && phones.find((p) => p.id === ids[0]);
  const retry = alert?.trouble.map((p) => p.id) || [];
  const said = resting ? { say: w.t("press_to_alert", { name: targetName(s, w, ids, "everyone_in") }) } : lines(s, w, alert, phase, desk.now());

  const [label, press] = resting ? [w.t("alert"), () => { setAdding(false); desk.send("call", ids); }]
    : s.sending ? [w.t("cancel"), desk.giveUp]
    : s.alert.stopped || phase === "done" ? [w.t("done"), desk.close]
    : phase === "bad" ? [w.t("retry"), () => desk.retry(retry)]
    : [w.t("cancel"), desk.stop];
  const aside = !alert || s.sending || s.alert.stopped ? null
    : phase === "unsure" || (phase === "bad" && alert.settled) ? [w.t("done"), desk.close]
    : phase === "bad" ? [w.t("cancel"), desk.stop] : null;
  const attached = s.message || s.voice.state !== "idle";

  return html`<main class="one"
      onTouchStart=${(e) => { touch.current = e.target.closest("input, .quick") ? null : [e.touches[0].clientX, e.touches[0].clientY]; }}
      onTouchEnd=${(e) => {
        if (!touch.current) return;
        const [dx, dy] = [e.changedTouches[0].clientX - touch.current[0], e.changedTouches[0].clientY - touch.current[1]];
        if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) move((dx < 0) === (w.dir === "ltr") ? 1 : -1);
      }}>
    <${Top} w=${w} />
    <${Notice} s=${s} w=${w} desk=${desk} />
    ${resting && html`<${OtherAlert} s=${s} w=${w} desk=${desk} />`}
    <${Spoken} alert=${alert} s=${s} w=${w} />
    <div class="whose">
      ${resting && targets.length > 1 && html`<${Step} label=${w.t("previous")} onClick=${() => move(-1)} />`}
      <h1 dir="auto">${name}</h1>
      ${resting && targets.length > 1 && html`<${Step} next label=${w.t("next")} onClick=${() => move(1)} />`}
    </div>
    <p class="resting">${only ? restingText(w, only) : ""}</p>
    <${Dial} prefs=${s.prefs} phase=${phase} label=${label} onPress=${press} />
    <p class="say" dir="auto">${said.say}</p>
    <p class="sub">${s.alert?.kind === "test" && alert ? w.t("test_note") : said.sub}</p>
    ${!resting && html`<div class="after">${aside && html`<button type="button" class="aside" onClick=${aside[1]}>${aside[0]}</button>`}</div>`}
    ${alert && !s.sending && alert.phones.length > 1 && html`<ul class="each">${alert.phones.map((p) => html`<li key=${p.id} data-tone=${p.status.tone}>
      <strong dir="auto">${p.name}</strong><span>${statusText(w, p)}</span>
      ${p.status.retry && !s.alert.stopped && phase !== "bad" && html`<button type="button" class="aside" aria-label=${w.t("retry_name", { name: p.name })} onClick=${() => desk.retry([p.id])}>${w.t("retry")}</button>`}</li>`)}</ul>`}
    ${resting && (adding || attached
      ? html`<div class="add"><${MessageBox} s=${s} w=${w} desk=${desk} /><${Quick} s=${s} w=${w} desk=${desk} /><${Voice} s=${s} w=${w} desk=${desk} /></div>`
      : html`<button type="button" class="aside" onClick=${() => setAdding(true)}>${w.t("message_hint")}</button>`)}
  </main>`;
}

function Top({ w }) {
  return html`<nav class="top"><${MenuLink} w=${w} /><a class="menu-link" href="#/look">${w.t("settings_short")}</a></nav>`;
}

function Step({ next, label, onClick }) {
  return html`<button type="button" class=${next ? "step next" : "step"} aria-label=${label} onClick=${onClick}>
    <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M15 4l-8 8 8 8" fill="none" stroke="currentColor" stroke-width="3" /></svg></button>`;
}
