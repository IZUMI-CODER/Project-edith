// Settings: how the button looks, moves and talks. The button stays in view while you choose.
import { html, useEffect, useRef, useState } from "../core/ui.js";
import { COLORS, OPTIONS } from "../core/prefs.js";
import { quickMessages } from "../core/parts.js";
import { Dial } from "../faces/dial.js";
import { Button, Choice, Field, Form, Page } from "./parts.js";

const any = (all) => all[Math.floor(Math.random() * all.length)];

export function Look({ s, w, desk }) {
  const { prefs } = s;
  const quick = quickMessages(s, w);
  const [draft, setDraft] = useState(0);
  const [show, setShow] = useState(0); // goes up each time the waiting lights should run
  const [phase, setPhase] = useState("ready");
  const timer = useRef(null);
  useEffect(() => {
    if (!show) return undefined;
    setPhase("find");
    timer.current = setTimeout(() => setPhase("ready"), 2600);
    return () => clearTimeout(timer.current);
  }, [show]);

  const set = (change) => { desk.setPrefs(change); if (change.wait) setShow(show + 1); };
  const pick = (key, title) => html`<${Choice} name=${key} legend=${w.t(title || `look_${key}`)} value=${prefs[key]} onPick=${(value) => set({ [key]: value })}
    options=${OPTIONS[key].map((value) => ({ value, label: w.t(`${key}_${value}`) }))} />`;
  const move = (from, to) => {
    const ids = s.phones.map((p) => p.id);
    ids.splice(to, 0, ...ids.splice(from, 1));
    desk.setPrefs({ order: ids });
  };
  return html`<${Page} w=${w} title=${w.t("settings")} back="#/">
    <div class="preview"><${Dial} office prefs=${prefs} phase=${phase} label=${w.t("alert")} onPress=${() => setShow(show + 1)} /></div>
    <p class="hint">${w.t("preview_hint")}</p>
    <${Choice} className="colors" name="color" legend=${w.t("look_color")} value=${prefs.color} onPick=${(color) => set({ color })}
      options=${OPTIONS.color.map((c) => ({ value: c, label: w.t(`color_${c}`), style: { "--swatch": COLORS[c] } }))} />
    ${pick("bg")}${pick("shape")}${pick("style")}${pick("wait")}${pick("lights")}${pick("font")}${pick("talk")}
    <${Button} kind="line" onClick=${() => set(Object.fromEntries(["color", "bg", "shape", "style", "wait", "lights", "font"].map((k) => [k, any(OPTIONS[k])])))}>${w.t("surprise")}<//>
    ${pick("text", "text_size")}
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
