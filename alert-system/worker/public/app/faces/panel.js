// Panel: everything on one surface, like the control panel of a building's call system.
// Phones are lit keys. After sending, the same keys become the indicator lamps, so an
// expert never leaves this screen. The emergency button sits under a lid.
import { html, cx, useEffect, useRef } from "../core/ui.js";
import { MessageBox, NoPhones, Notice, OtherAlert, Quick, Spoken, Voice, restingText, statusText, stoppedText, targetName, useAlert, useCover } from "../core/parts.js";

export default function Panel({ s, w, desk }) {
  const alert = useAlert(s, desk);
  const cover = useCover(s);
  const phones = desk.paired();
  const chosen = desk.recipients().map((p) => p.id);
  const press = useRef(null);
  useEffect(() => { if (s.armed) press.current?.focus({ preventScroll: true }); }, [!!s.armed]);

  if (!phones.length) {
    return html`<main class="panel"><${Readout} s=${s} w=${w} text=${w.t("no_phones")} /><${NoPhones} s=${s} w=${w} /></main>`;
  }

  const readout = s.sending ? `${w.t("sending")}: ${targetName(s, w, s.sending.phones)}`
    : s.alert?.stopped ? stoppedText(s, w)
    : alert ? [w.t(`kind_${s.alert.kind}`), alert.answered && w.t("n_answered", { n: alert.answered }), alert.ringing && w.t("n_ringing", { n: alert.ringing }), alert.trouble.length && w.t("n_trouble", { n: alert.trouble.length })].filter(Boolean).join("  ·  ")
    : chosen.length ? targetName(s, w, chosen) : w.t("nobody");

  return html`<main class=${cx("panel", alert && "showing", s.armed && "lid-up")}
      onKeyDown=${(e) => { if (e.key === "Escape") desk.disarm(); }}>
    <${Readout} s=${s} w=${w} text=${readout} />
    <${Notice} s=${s} w=${w} desk=${desk} />
    <${OtherAlert} s=${s} w=${w} desk=${desk} />
    <${Spoken} alert=${alert} s=${s} w=${w} />

    <section class="lamps" aria-label=${w.t("phones")}>
      ${alert ? alert.phones.map((p) => html`<${Lamp} p=${p} w=${w} desk=${desk} stopped=${!!s.alert.stopped} />`)
        : html`${phones.length > 1 && html`<button type="button" class=${cx("key", phones.length % 2 === 0 && "all")} aria-pressed=${chosen.length === phones.length}
              onClick=${() => desk.choose(chosen.length === phones.length ? [] : null)}>
              <span class="lens"></span><span class="legend">${w.t("everyone")}</span></button>`}
          ${phones.map((p) => html`<button type="button" class="key" aria-pressed=${chosen.includes(p.id)} onClick=${() => desk.toggle(p.id)}>
            <span class="lens"></span>
            <span class="legend" dir="auto">${p.name}</span>
            <span class=${cx("rest", p.line === "off" && "off")}>${restingText(w, p)}</span>
          </button>`)}`}
    </section>

    ${alert ? html`<section class="controls after">
        ${!s.alert.stopped && html`<button type="button" class="key big halt" onClick=${desk.stop}>${w.t("stop_all")}</button>`}
        <button type="button" class="key big" onClick=${desk.close}>${w.t("done")}</button>
      </section>`
    : html`<section class="words">
        <${MessageBox} s=${s} w=${w} desk=${desk} />
        <${Voice} s=${s} w=${w} desk=${desk} />
        <${Quick} s=${s} w=${w} desk=${desk} />
        <button type="button" class="key test" disabled=${!!s.sending} onClick=${() => desk.send("test")}>${w.t("test")}</button>
      </section>
      <section class="controls">
        <button type="button" class="key big come" disabled=${!!s.sending} onClick=${() => desk.send("call")}>${w.t("come")}</button>
        <div class="guard">
          <button type="button" class="lid" tabindex=${s.armed ? -1 : 0} aria-hidden=${!!s.armed} disabled=${!!s.sending}
            onClick=${() => desk.arm()} aria-label=${w.t("lift")}>${w.t("emergency")}</button>
          <button type="button" class="plunger" ref=${press} tabindex=${s.armed ? 0 : -1} aria-hidden=${!s.armed}
            onClick=${desk.fire} aria-label=${s.armed ? `${w.t("send_now")}. ${w.t("emergency")}: ${targetName(s, w, s.armed.phones, "everyone_in")}` : null}>
            <span>${w.t("send_now")}</span></button>
          <span class="closing" aria-hidden="true">${cover && w.t("cover_closing", { n: cover })}</span>
        </div>
      </section>`}
  </main>`;
}

function Readout({ s, w, text }) {
  return html`<header class="readout">
    <h1 dir="auto">${text}</h1>
    <a class="menu-link" href="#/menu">${w.t("menu")}</a>
  </header>`;
}

function Lamp({ p, w, desk, stopped }) {
  const inside = html`<span class="lens"></span><span class="legend" dir="auto">${p.name}</span><span class="rest">${statusText(w, p)}</span>`;
  // A phone that wasn't reached is its own retry key.
  if (p.status.retry && !stopped) {
    return html`<button type="button" class="key lamp" data-tone=${p.status.tone} data-state=${p.status.key} onClick=${() => desk.retry([p.id])}>${inside}<span class="again">${w.t("retry")}</span></button>`;
  }
  return html`<div class="key lamp" data-tone=${p.status.tone} data-state=${p.status.key}>${inside}</div>`;
}
