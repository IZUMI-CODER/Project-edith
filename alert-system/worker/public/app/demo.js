// The real screens with a pretend family. Nothing here reaches a real phone.
import { createDesk } from "./core/desk.js";
import { demoApi } from "./core/demo.js";
import { App } from "./core/app.js";
import { firstLanguage } from "./core/words.js";
import { html, render, useStore } from "./core/ui.js";

const ask = new URLSearchParams(location.search);
const lang = ask.get("lang") || firstLanguage();
const cache = { read: () => null, write() {}, writeLook() {}, readDone: () => [], writeDone() {}, clear() {} };
const desk = createDesk(demoApi(lang, { prefs: { ...Object.fromEntries(ask), lang }, empty: ask.has("empty") }), { cache, lang });
window.desk = desk;

function Bar() {
  const ar = useStore(desk).prefs.lang === "ar";
  return html`<nav class="demo-bar" dir=${ar ? "rtl" : "ltr"}>
    <p>${ar ? "صفحة للتجربة. لا شيء هنا يرنّ على هاتف حقيقي." : "Practice page. Nothing here rings a real phone."}</p>
    <button type="button" onClick=${() => { const q = new URLSearchParams(location.search); q.set("lang", ar ? "en" : "ar"); location.search = q; }}>${ar ? "English" : "العربية"}</button>
  </nav>`;
}

desk.start();
render(html`${!ask.has("bare") && html`<${Bar} />`}<${App} desk=${desk} />`, document.getElementById("app"));
