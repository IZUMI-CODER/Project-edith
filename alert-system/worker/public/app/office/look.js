// Settings: how the button looks, moves and talks. The button stays in view while you choose.
import { html, useEffect, useRef, useState } from "../core/ui.js";
import { COLORS, OPTIONS, paint } from "../core/prefs.js";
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
  return html`<${Page} w=${w} title=${w.t("settings")} back="#/">
    <div class="preview" style=${{ ...paint(prefs).css, background: paint(prefs).paper }}><${Dial} prefs=${prefs} phase=${phase} label=${w.t("alert")} onPress=${() => setShow(show + 1)} /></div>
    <p class="hint">${w.t("preview_hint")}</p>
    <${Choice} className="colors" name="color" legend=${w.t("look_color")} value=${prefs.color} onPick=${(color) => set({ color })}
      options=${OPTIONS.color.map((c) => ({ value: c, label: w.t(`color_${c}`), style: { "--swatch": COLORS[c] } }))} />
    ${pick("bg")}${pick("pattern")}
    ${prefs.pattern !== "none" && html`<${Choice} className="colors" name="second" legend=${w.t("look_second")} value=${prefs.second} onPick=${(second) => set({ second })}
      options=${OPTIONS.second.map((c) => ({ value: c, label: w.t(c === "auto" ? "second_auto" : `color_${c}`), className: c === "auto" ? "auto" : "", style: { "--swatch": COLORS[c] || "transparent" } }))} />`}
    ${pick("shape")}${pick("style")}${pick("wait")}${pick("lights")}${pick("font")}${pick("talk")}
    <${Button} kind="line" onClick=${() => set(Object.fromEntries(["color", "bg", "pattern", "second", "shape", "style", "wait", "lights", "font"].map((k) => [k, any(OPTIONS[k])])))}>${w.t("surprise")}<//>
    ${pick("motion")}${pick("text", "text_size")}
    <${Choice} name="lang" legend=${w.t("language")} value=${prefs.lang} onPick=${(lang) => desk.setPrefs({ lang })} options=${[{ value: "en", label: "English" }, { value: "ar", label: "العربية" }]} />
    <section><h2>${w.t("quick_edit")}</h2>
      <ul class="rows order">${quick.map((text, i) => html`<li><strong dir="auto">${text}</strong>
        <button type="button" class="aside" aria-label=${`${w.t("delete")}: ${text}`} onClick=${() => desk.setPrefs({ quick: quick.filter((_, n) => n !== i) })}>${w.t("delete")}</button></li>`)}</ul>
      ${quick.length < 8 && html`<${Form} key=${draft} onSubmit=${(input) => { if (input.quick) { desk.setPrefs({ quick: [...quick, input.quick] }); setDraft(draft + 1); } }}>
        <${Field} w=${w} id="quick" label=${w.t("quick_new")} maxlength="60" autocomplete="off" />
        <${Button} kind="line" type="submit">${w.t("add")}<//><//>`}</section>
    <a class="btn" href="#/">${w.t("done")}</a>
  <//>`;
}
