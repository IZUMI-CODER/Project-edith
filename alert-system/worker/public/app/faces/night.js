// Night: a bedside clock. The time up top, everything you touch within reach of one thumb
// at the bottom. Names sit on a dial like stations on a radio.
import { html, cx, useEffect, useRef, useTick } from "../core/ui.js";
import { MenuLink, MessageBox, NoPhones, Notice, OtherAlert, Quick, Spoken, Voice, restingText, statusText, stoppedText, targetName, useAlert, useCover } from "../core/parts.js";

export default function Night({ s, w, desk }) {
  const alert = useAlert(s, desk);
  const cover = useCover(s);
  useTick(true, 5000);
  const phones = desk.paired();
  const chosen = desk.recipients();
  const all = chosen.length === phones.length && phones.length > 1;
  const one = chosen.length === 1 ? chosen[0] : null;

  return html`<main class=${cx("night", alert && "showing")} onKeyDown=${(e) => { if (e.key === "Escape") desk.disarm(); }}>
    <header>
      <h1 class="sr-only">${s.family.name}</h1>
      <${MenuLink} w=${w} />
      <time class="clock">${w.time(Date.now())}</time>
      <${Notice} s=${s} w=${w} desk=${desk} />
      <${OtherAlert} s=${s} w=${w} desk=${desk} />
    </header>
    <${Spoken} alert=${alert} s=${s} w=${w} />

    ${!phones.length ? html`<${NoPhones} s=${s} w=${w} />`
    : alert ? html`<div class="reach">
        <p class="what">${s.alert.stopped ? stoppedText(s, w) : `${w.t(`kind_${s.alert.kind}`)}${w.comma}${w.time(s.alert.at)}`}${s.alert.kind === "test" ? ` ${w.t("test_note")}` : ""}</p>
        <ul class="results">${alert.phones.map((p) => html`<li data-tone=${p.status.tone}>
          <span class="name" dir="auto">${p.name}</span><span class="state">${statusText(w, p)}</span>
          ${p.status.retry && !s.alert.stopped && html`<button type="button" onClick=${() => desk.retry([p.id])} aria-label=${w.t("retry_name", { name: p.name })}>${w.t("retry")}</button>`}
        </li>`)}</ul>
        <div class="bars">
          ${!s.alert.stopped && html`<button type="button" class="bar halt" onClick=${desk.stop}>${w.t("stop_all")}</button>`}
          <button type="button" class="bar come" onClick=${() => { desk.close(); desk.choose(null); }}>${w.t("done")}</button>
        </div>
      </div>`
    : html`<div class="reach">
        <details class="say" hidden=${!!s.armed}>
          <summary>${s.message || (s.voice.state === "ready" ? w.t("voice_ready", { n: s.voice.seconds }) : w.t("message_hint"))}</summary>
          <${MessageBox} s=${s} w=${w} desk=${desk} />
          <${Quick} s=${s} w=${w} desk=${desk} limit=${4} />
          <${Voice} s=${s} w=${w} desk=${desk} />
          <button type="button" class="test" onClick=${() => desk.send("test")}>${w.t("test")}</button>
        </details>
        <${Dial} phones=${phones} all=${all} one=${one} w=${w} desk=${desk} />
        <p class="tuned">${one ? restingText(w, one) : ""}</p>
        <div class=${cx("bars", s.armed && "armed")}>
          ${s.armed ? html`
            <button type="button" class="bar calm" onClick=${desk.disarm}>${w.t("go_back")} (${cover})</button>
            <button type="button" class="bar fire" onClick=${desk.fire}>
              <span>${w.t("send_now")}</span><small>${w.t("emergency")}: ${targetName(s, w, s.armed.phones, "everyone_in")}</small></button>`
          : html`
            <button type="button" class="bar emergency" disabled=${!!s.sending} onClick=${() => desk.arm()}>${w.t("emergency")}</button>
            <button type="button" class="bar come" disabled=${!!s.sending || !chosen.length} onClick=${() => desk.send("call")}>
              ${s.sending ? w.t("sending") : one ? w.t("come_to", { name: one.name }) : w.t("come_to", { name: w.t("everyone_in") })}</button>`}
        </div>
      </div>`}
  </main>`;
}

function Dial({ phones, all, one, w, desk }) {
  const box = useRef(null);
  const at = all ? "all" : one?.id;
  // Brings the chosen name to the middle, the way a dial turns to a station.
  useEffect(() => {
    const strip = box.current;
    const name = strip?.querySelector('[aria-checked="true"]');
    if (name) strip.scrollTo({ left: name.offsetLeft - (strip.clientWidth - name.offsetWidth) / 2, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [at]);
  const stations = [...(phones.length > 1 ? [{ id: "all", name: w.t("everyone") }] : []), ...phones];
  const tune = (id) => desk.choose(id === "all" ? null : [id]);
  const step = (e) => {
    const move = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!move) return;
    e.preventDefault();
    const forward = (e.key === "ArrowRight" || e.key === "ArrowLeft") && w.dir === "rtl" ? -move : move;
    const next = stations[(stations.findIndex((x) => x.id === at) + forward + stations.length) % stations.length];
    tune(next.id);
    e.currentTarget.querySelector(`[data-id="${next.id}"]`)?.focus();
  };
  return html`<div class="dial" ref=${box} role="radiogroup" aria-label=${w.t("who")} onKeyDown=${step}>
    ${stations.map((p) => html`<button type="button" role="radio" data-id=${p.id} aria-checked=${at === p.id} tabindex=${at === p.id ? 0 : -1}
      class=${cx(p.line === "off" && "off")} dir="auto" onClick=${() => tune(p.id)}>${p.name}</button>`)}
  </div>`;
}
