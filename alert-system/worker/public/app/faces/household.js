// Household: the name plates by a front door. Ring someone's bell and their plate opens
// with what you can send. What happened to it is written on their plate.
import { html, cx, useEffect, useRef, useState } from "../core/ui.js";
import { MenuLink, MessageBox, NoPhones, Notice, OtherAlert, Quick, Spoken, Voice, restingText, statusText, stoppedText, targetName, useAlert, useCover } from "../core/parts.js";

export default function Household({ s, w, desk }) {
  const alert = useAlert(s, desk);
  useCover(s);
  const [open, setOpen] = useState(null); // a phone id, or "all"
  const phones = desk.paired();

  const ring = (id) => {
    desk.disarm();
    if (open === id) { setOpen(null); return; }
    desk.choose(id === "all" ? null : [id]);
    setOpen(id);
  };
  const done = () => { desk.close(); desk.choose(null); setOpen(null); };

  return html`<main class="household" onKeyDown=${(e) => { if (e.key === "Escape") { if (s.armed) desk.disarm(); else setOpen(null); } }}>
    <header><h1 dir="auto">${s.family.name}</h1><${MenuLink} w=${w} /></header>
    <${Notice} s=${s} w=${w} desk=${desk} />
    <${OtherAlert} s=${s} w=${w} desk=${desk} />
    <${Spoken} alert=${alert} s=${s} w=${w} />
    ${!phones.length && html`<${NoPhones} s=${s} w=${w} />`}

    ${alert ? html`
      <p class="sent-line">${s.alert.stopped ? stoppedText(s, w) : `${w.t(`kind_${s.alert.kind}`)}${w.comma}${w.time(s.alert.at)}`}
        ${s.alert.kind === "test" && html`<span>${w.t("test_note")}</span>`}</p>
      <ul class="plates">${alert.phones.map((p) => html`<li class="plate told" data-tone=${p.status.tone} data-state=${p.status.key}>
        <div class="card">
          <span class="name" dir="auto">${p.name}</span>
          <span class="state">${statusText(w, p)}</span>
        </div>
        ${p.status.retry && !s.alert.stopped && html`<button type="button" class="again" onClick=${() => desk.retry([p.id])}
          aria-label=${w.t("retry_name", { name: p.name })}>${w.t("retry")}</button>`}
      </li>`)}</ul>
      <div class="after">
        ${!s.alert.stopped && html`<button type="button" class="halt" onClick=${desk.stop}>${w.t("stop_all")}</button>`}
        <button type="button" class="finish" onClick=${done}>${w.t("done")}</button>
      </div>`
    : html`<ul class=${cx("plates", open && "one-open")}>
      ${phones.length > 1 && html`<${Plate} id="all" name=${w.t("everyone")} s=${s} w=${w} desk=${desk} open=${open === "all"} ring=${ring} />`}
      ${phones.map((p) => html`<${Plate} key=${p.id} id=${p.id} name=${p.name} note=${restingText(w, p)} quiet=${p.line === "off"}
        s=${s} w=${w} desk=${desk} open=${open === p.id} ring=${ring} />`)}
    </ul>`}
  </main>`;
}

function Plate({ id, name, note, quiet, s, w, desk, open, ring }) {
  const box = useRef(null);
  useEffect(() => { if (open) box.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [open]);
  return html`<li class=${cx("plate", open && "open")} ref=${box}>
    <button type="button" class="card" aria-expanded=${open} onClick=${() => ring(id)}>
      <span class="name" dir="auto">${name}</span>
      ${note && html`<span class=${cx("state", quiet && "quiet")}>${note}</span>`}
      <span class="bell" aria-hidden="true"></span>
    </button>
    ${open && html`<div class="choices">
      ${s.armed ? html`<div class="sure">
          <p>${w.t("sure", { name: targetName(s, w, s.armed.phones, "everyone_in") })}</p>
          <button type="button" class="send-now" onClick=${desk.fire}>${w.t("send_now")}</button>
          <button type="button" class="not-now" onClick=${desk.disarm}>${w.t("go_back")}</button>
        </div>`
      : html`<div class="two">
          <button type="button" class="come" disabled=${!!s.sending} onClick=${() => desk.send("call")}>${s.sending ? w.t("sending") : w.t("come")}</button>
          <button type="button" class="emergency" disabled=${!!s.sending} onClick=${() => desk.arm()}>${w.t("emergency")}</button>
        </div>
        <${MessageBox} s=${s} w=${w} desk=${desk} />
        <${Quick} s=${s} w=${w} desk=${desk} />
        <${Voice} s=${s} w=${w} desk=${desk} />
        <button type="button" class="test" disabled=${!!s.sending} onClick=${() => desk.send("test")}>${w.t("test")}</button>`}
    </div>`}
  </li>`;
}
