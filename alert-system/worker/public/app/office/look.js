// How it looks: which interface, and how it's tuned.
import { html, useState } from "../core/ui.js";
import { ACCENTS, FACES, SIZES } from "../core/prefs.js";
import { quickMessages } from "../core/parts.js";
import { Button, Choice, Field, Form, Page } from "./parts.js";

export function Look({ s, w, desk }) {
  const { prefs } = s;
  const look = prefs.looks[prefs.face];
  const quick = quickMessages(s, w);
  const [draft, setDraft] = useState(0);
  const sizes = SIZES.map((value) => ({ value, label: w.t(value) }));
  const move = (from, to) => {
    const ids = s.phones.map((p) => p.id);
    ids.splice(to, 0, ...ids.splice(from, 1));
    desk.setPrefs({ order: ids });
  };
  return html`<${Page} w=${w} title=${w.t("settings")}>
    <${Choice} className="faces" name="face" legend=${w.t("layout")} value=${prefs.face} onPick=${(face) => desk.setPrefs({ face })}
      options=${FACES.map((f) => ({ value: f, label: w.t(`face_${f}`), about: w.t(`about_${f}`), className: `swatch-face face-${f}`, accent: prefs.looks[f].accent }))} />
    <${Choice} className="accents" name="accent" legend=${w.t("accent")} value=${look.accent} onPick=${(accent) => desk.setLook({ accent })}
      options=${ACCENTS[prefs.face].map((a) => ({ value: a, label: w.t(a), className: `swatch face-${prefs.face}`, accent: a }))} />
    <${Choice} name="text" legend=${w.t("text_size")} value=${look.text} onPick=${(text) => desk.setLook({ text })} options=${sizes} />
    <${Choice} name="buttons" legend=${w.t("button_size")} value=${look.buttons} onPick=${(buttons) => desk.setLook({ buttons })} options=${sizes} />
    <${Choice} name="hand" legend=${w.t("hand")} value=${look.hand} onPick=${(hand) => desk.setLook({ hand })} options=${["left", "right"].map((value) => ({ value, label: w.t(value) }))} />
    <${Choice} name="lang" legend=${w.t("language")} value=${prefs.lang} onPick=${(lang) => desk.setPrefs({ lang })} options=${[{ value: "en", label: "English" }, { value: "ar", label: "العربية" }]} />
    ${s.phones.length > 1 && html`<section><h2>${w.t("phone_order")}</h2>
      <ol class="rows order">${s.phones.map((p, i) => html`<li key=${p.id}><strong dir="auto">${p.name}</strong>
        <button type="button" disabled=${i === 0} aria-label=${w.t("up", { name: p.name })} onClick=${() => move(i, i - 1)}><${Arrow} /></button>
        <button type="button" disabled=${i === s.phones.length - 1} aria-label=${w.t("down", { name: p.name })} onClick=${() => move(i, i + 1)}><${Arrow} down /></button></li>`)}</ol></section>`}
    <section><h2>${w.t("quick_edit")}</h2>
      <ul class="rows order">${quick.map((text, i) => html`<li><strong dir="auto">${text}</strong>
        <button type="button" class="aside" aria-label=${`${w.t("delete")}: ${text}`} onClick=${() => desk.setPrefs({ quick: quick.filter((_, n) => n !== i) })}>${w.t("delete")}</button></li>`)}</ul>
      ${quick.length < 8 && html`<${Form} key=${draft} onSubmit=${(input) => { if (input.quick) { desk.setPrefs({ quick: [...quick, input.quick] }); setDraft(draft + 1); } }}>
        <${Field} w=${w} id="quick" label=${w.t("quick_new")} maxlength="60" autocomplete="off" />
        <${Button} kind="line" type="submit">${w.t("add")}<//><//>`}</section>
    <a class="btn" href="#/">${w.t("done")}</a>
  <//>`;
}

function Arrow({ down }) {
  return html`<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d=${down ? "M3 8h14l-7 8z" : "M3 12h14l-7-8z"} fill="currentColor" /></svg>`;
}
