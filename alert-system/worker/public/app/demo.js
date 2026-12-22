// The four interfaces with a pretend family. Nothing here reaches a real phone.
import { ACCENTS, FACES, SIZES } from "./core/prefs.js";
import { createDesk } from "./core/desk.js";
import { demoApi } from "./core/demo.js";
import { App } from "./core/app.js";
import { firstLanguage } from "./core/words.js";
import { html, render, useStore } from "./core/ui.js";

const ask = new URLSearchParams(location.search);
const lang = ask.get("lang") || firstLanguage();
const face = FACES.includes(ask.get("face")) ? ask.get("face") : "household";
const look = { accent: ask.get("accent"), text: ask.get("text"), buttons: ask.get("buttons"), hand: ask.get("hand") };
const cache = { read: () => null, write() {}, writeLook() {}, readDone: () => [], writeDone() {}, clear() {} };
const desk = createDesk(demoApi(lang, { prefs: { face, lang, looks: { [face]: look } }, empty: ask.has("empty") }), { cache, lang });
window.desk = desk;

const LABELS = {
  en: { household: "Household", panel: "Panel", plain: "Plain", night: "Night", note: "Practice page. Nothing here rings a real phone." },
  ar: { household: "البيت", panel: "اللوحة", plain: "الواضح", night: "الليل", note: "صفحة للتجربة. لا شيء هنا يرنّ على هاتف حقيقي." },
};

function Bar() {
  const s = useStore(desk);
  const l = LABELS[s.prefs.lang];
  const now = s.prefs.looks[s.prefs.face];
  const say = (en, ar) => (s.prefs.lang === "ar" ? ar : en);
  const pick = (face) => { desk.close(); desk.disarm(); desk.setPrefs({ face }); location.hash = "#/"; };
  return html`<nav class="demo-bar" dir=${s.prefs.lang === "ar" ? "rtl" : "ltr"}>
    <p>${l.note}</p>
    <div>${FACES.map((f) => html`<button type="button" aria-pressed=${s.prefs.face === f} onClick=${() => pick(f)}>${l[f]}</button>`)}</div>
    <div>
      <button type="button" onClick=${() => { const q = new URLSearchParams(location.search); q.set("lang", say("ar", "en")); q.set("face", s.prefs.face); location.search = q; }}>${say("العربية", "English")}</button>
      <button type="button" onClick=${() => desk.setLook({ accent: next(ACCENTS[s.prefs.face], now.accent) })}>${say("Color", "اللون")}</button>
      <button type="button" onClick=${() => desk.setLook({ text: next(SIZES, now.text), buttons: next(SIZES, now.buttons) })}>${say("Size", "الحجم")}</button>
      <button type="button" onClick=${() => desk.setLook({ hand: now.hand === "left" ? "right" : "left" })}>${say("Hand", "اليد")}</button>
    </div>
  </nav>`;
}

const next = (all, now) => all[(all.indexOf(now) + 1) % all.length];

desk.start();
render(html`${!ask.has("bare") && html`<${Bar} />`}<${App} desk=${desk} />`, document.getElementById("app"));
