// How one person likes their button. Saved with their sign-in, so it follows them between
// devices.

// Fixed colors rather than a free picker, so the words on them can always be read.
export const COLORS = { orange: "#de6a00", red: "#c9211e", pink: "#cf2f7b", blue: "#1f62c4", teal: "#0b7c80", green: "#25803a", yellow: "#f2b705", black: "#1d2123" };

export const OPTIONS = {
  color: Object.keys(COLORS),
  bg: ["light", "dark", "full"],
  shape: ["round", "soft", "square"],
  style: ["raised", "colored", "flat", "outline"],
  wait: ["chase", "fill", "ripples", "sparkle"],
  lights: ["dashes", "dots", "line"],
  font: ["normal", "rounded", "newspaper", "typewriter"],
  talk: ["funny", "dramatic", "football", "plain"],
  text: ["normal", "large", "largest"],
};

const systemDark = () => !!globalThis.matchMedia?.("(prefers-color-scheme: dark)").matches;

export function readPrefs(saved, lang) {
  const prefs = saved && typeof saved === "object" ? saved : {};
  const picked = Object.fromEntries(Object.entries(OPTIONS).map(([key, all]) => [key, all.includes(prefs[key]) ? prefs[key] : all[0]]));
  if (!OPTIONS.bg.includes(prefs.bg)) picked.bg = systemDark() ? "dark" : "light";
  return {
    ...picked,
    lang: ["en", "ar"].includes(prefs.lang) ? prefs.lang : lang,
    order: Array.isArray(prefs.order) ? prefs.order : [],
    quick: Array.isArray(prefs.quick) ? prefs.quick.filter((q) => typeof q === "string" && q.trim()).slice(0, 8) : null,
  };
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
// `share` of a, the rest b.
export function mix(a, b, share) {
  const [x, y] = [rgb(a), rgb(b)];
  return `#${x.map((v, i) => Math.round(v * share + y[i] * (1 - share)).toString(16).padStart(2, "0")).join("")}`;
}

const INK = "#1d2123";
const FONTS = {
  normal: "system-ui, -apple-system, Roboto, sans-serif",
  rounded: '"Readex Pro", "Readex", system-ui, sans-serif',
  newspaper: 'Georgia, "Noto Serif", "Markazi", "Markazi Text", serif',
  typewriter: '"B612 Mono", ui-monospace, "Courier New", monospace',
};

// Every color on the page, worked out from the two choices that matter: color and background.
// The menu pages stay light or dark; a whole page of settings on bright pink is hard to read.
export function paint(prefs, office = false) {
  const c = COLORS[prefs.color];
  const on = ["yellow", "orange"].includes(prefs.color) ? INK : "#ffffff";
  const bg = office && prefs.bg === "full" ? "light" : prefs.bg;
  const v = bg === "full" ? { paper: c, ink: on, soft: on, off: mix(on, c, 0.38), cap: "#ffffff", capink: INK, edge: mix(c, "#000000", 0.55), go: on, ok: on, bad: on }
    : bg === "dark" ? { paper: "#17191b", ink: "#f3f4f4", soft: "#a9b1b5", off: "#454d51", cap: "#30363a", capink: "#f3f4f4", edge: "#07090a", go: prefs.color === "black" ? "#f3f4f4" : mix(c, "#ffffff", 0.7), ok: "#35c06d", bad: "#ff9d92" }
    : { paper: "#e3e5e6", ink: INK, soft: "#4b5357", off: "#b4babd", cap: "#fbfbfb", capink: INK, edge: "#a4abae", go: prefs.color === "yellow" ? "#a87900" : c, ok: "#138a43", bad: "#a30d09" };
  const accent = bg === "dark" ? v.go : c;
  const accentInk = bg === "dark" ? "#17191b" : on;
  if (prefs.style === "colored") Object.assign(v, bg === "full" ? { cap: v.ink, capink: on === INK ? "#ffffff" : INK } : { cap: accent, capink: accentInk, edge: mix(accent, "#000000", 0.6) });
  return {
    ...v,
    css: {
      "--paper": v.paper, "--ink": v.ink, "--ink-soft": v.soft, "--rule": v.off, "--bad": v.bad, "--focus": v.ink,
      "--accent": accent, "--accent-ink": accentInk, "--cap": v.cap, "--cap-ink": v.capink, "--edge": v.edge,
      "--radius": "6px", "--font": FONTS[prefs.font], colorScheme: bg === "dark" ? "dark" : "light",
    },
  };
}

export function inOrder(phones, order) {
  const place = (p) => { const i = order.indexOf(p.id); return i < 0 ? order.length : i; };
  return [...phones].sort((a, b) => place(a) - place(b));
}
