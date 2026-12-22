// Puts the chosen interface on the page: its layout, its stylesheet, and the person's
// accent, sizes, hand and language.
import { cx, html, useEffect } from "./ui.js";
import Household from "../faces/household.js";
import Night from "../faces/night.js";
import Panel from "../faces/panel.js";
import Plain from "../faces/plain.js";

export const LAYOUTS = { household: Household, panel: Panel, plain: Plain, night: Night };

// Browser chrome colors, so the top of the phone matches the page.
const TOP = { household: { spruce: "#1f4239", navy: "#1c3454", plum: "#4b2542", slate: "#37424a", olive: "#454720" }, panel: "#c6cbc1", plain: "#ffffff", night: "#070605" };

export function Face({ prefs, w, office, children }) {
  const look = prefs.looks[prefs.face];
  useEffect(() => {
    const page = document.documentElement;
    page.lang = w.lang;
    page.dir = w.dir;
    page.dataset.text = look.text;
    page.style.setProperty("--dir", w.dir);
    const color = office && prefs.face === "household" ? "#fdfefc" : TOP[prefs.face][look.accent] || TOP[prefs.face];
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", color);
    page.style.background = color;
  });
  return html`<div class=${cx("face", `face-${prefs.face}`, office && "in-office")} lang=${w.lang} dir=${w.dir}
    data-accent=${look.accent} data-buttons=${look.buttons} data-hand=${look.hand}>${children}</div>`;
}
