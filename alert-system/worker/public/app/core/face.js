// Puts the person's colors, lettering, text size and language on the page.
import { cx, html, useEffect } from "./ui.js";
import { paint } from "./prefs.js";

export function Face({ prefs, w, office, children }) {
  const { css, paper } = paint(prefs, office);
  useEffect(() => {
    const page = document.documentElement;
    page.lang = w.lang;
    page.dir = w.dir;
    page.dataset.text = prefs.text;
    page.dataset.motion = prefs.motion;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", paper);
    page.style.background = paper;
  });
  return html`<div class=${cx("face", office ? "in-office" : "at-home")} lang=${w.lang} dir=${w.dir} style=${css}>${children}</div>`;
}
