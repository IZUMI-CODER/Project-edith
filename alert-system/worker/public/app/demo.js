// The four interfaces with a pretend family. Nothing here reaches a real phone.
import { ACCENTS, FACES, SIZES } from "./core/prefs.js";
import { createDesk } from "./core/desk.js";
import { demoApi } from "./core/demo.js";
import { Face, LAYOUTS } from "./core/face.js";
import { firstLanguage, speak } from "./core/words.js";
import { html, render, useStore } from "./core/ui.js";

const ask = new URLSearchParams(location.search);
const lang = ask.get("lang") || firstLanguage();
const face = FACES.includes(ask.get("face")) ? ask.get("face") : "household";
const look = { accent: ask.get("accent"), text: ask.get("text"), buttons: ask.get("buttons"), hand: ask.get("hand") };
const cache = { read: () => null, write() {}, writeLook() {}, clear() {} };
const desk = createDesk(demoApi(lang, { prefs: { face, lang, looks: { [face]: look } }, empty: ask.has("empty") }), { cache, lang });
window.desk = desk;

const LABELS = {
  en: { household: "Household", panel: "Panel", plain: "Plain", night: "Night", note: "Practice page. Nothing here rings a real phone." },
  ar: { household: "البيت", panel: "اللوحة", plain: "الواضح", night: "الليل", note: "صفحة للتجربة. لا شيء هنا يرنّ على هاتف حقيقي." },
};

function Demo() {
  const s = useStore(desk);
  const w = speak(s.prefs.lang);
  const l = LABELS[s.prefs.lang];
  const now = s.prefs.looks[s.prefs.face];
  const Layout = LAYOUTS[s.prefs.face];
  const pick = (change) => { desk.close(); desk.disarm(); desk.setPrefs(change); };
  return html`
    ${!ask.has("bare") && html`<nav class="demo-bar" dir=${w.dir}>
      <p>${l.note}</p>
      <div>${FACES.map((f) => html`<button type="button" aria-pressed=${s.prefs.face === f} onClick=${() => pick({ face: f })}>${l[f]}</button>`)}</div>
      <div>
        <button type="button" onClick=${() => { const q = new URLSearchParams(location.search); q.set("lang", s.prefs.lang === "ar" ? "en" : "ar"); q.set("face", s.prefs.face); location.search = q; }}>${s.prefs.lang === "ar" ? "English" : "العربية"}</button>
        <button type="button" onClick=${() => desk.setLook({ accent: next(ACCENTS[s.prefs.face], now.accent) })}>${s.prefs.lang === "ar" ? "اللون" : "Color"}</button>
        <button type="button" onClick=${() => desk.setLook({ text: next(SIZES, now.text), buttons: next(SIZES, now.buttons) })}>${s.prefs.lang === "ar" ? "الحجم" : "Size"}</button>
        <button type="button" onClick=${() => desk.setLook({ hand: now.hand === "left" ? "right" : "left" })}>${s.prefs.lang === "ar" ? "اليد" : "Hand"}</button>
      </div>
    </nav>`}
    <${Face} prefs=${s.prefs} w=${w}>${s.boot === "ready" && html`<${Layout} key=${s.prefs.face} s=${s} w=${w} desk=${desk} />`}<//>`;
}

const next = (all, now) => all[(all.indexOf(now) + 1) % all.length];

desk.start();
render(html`<${Demo} />`, document.getElementById("app"));
