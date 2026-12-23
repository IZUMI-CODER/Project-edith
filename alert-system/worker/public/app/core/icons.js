// Every icon, drawn on the same 24 square with the same line.
import { html } from "./ui.js";

const PATHS = {
  mic: html`<rect x="8.500" y="2.500" width="7" height="12" rx="3.500" /><path d="M5 11.500a7 7 0 0 0 14 0M12 18.500V22M8.500 22h7" />`,
  write: html`<path d="M4 20l1-4.500L16.500 4l3.500 3.500L8.500 19zM14 6.500l3.500 3.500" />`,
  play: html`<path d="M7 4.500l12 7.500-12 7.500z" fill="currentColor" />`,
  stop: html`<rect x="6" y="6" width="12" height="12" rx="1.500" fill="currentColor" />`,
  bin: html`<path d="M4 7h16M9.500 7V4h5v3M6.500 7l1 13h9l1-13M10.500 11v5.500M13.500 11v5.500" />`,
  tick: html`<path d="M4.500 12.500l5 5L20 6.500" />`,
  down: html`<path d="M4 8l8 8 8-8" />`,
  menu: html`<path d="M4 6.500h16M4 12h16M4 17.500h16" />`,
  dials: html`<path d="M3 7h9M18 7h3M3 17h3M12 17h9" /><circle cx="15" cy="7" r="2.800" /><circle cx="9" cy="17" r="2.800" />`,
};

export function Icon({ name, size = 24 }) {
  return html`<svg class="icon" viewBox="0 0 24 24" width=${size} height=${size} aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.300" stroke-linecap="round" stroke-linejoin="round">${PATHS[name]}</svg>`;
}
