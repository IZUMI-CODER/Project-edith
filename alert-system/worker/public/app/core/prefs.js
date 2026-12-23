// How one person likes their button. Saved with their sign-in, so it follows them between
// devices.

// Fixed colors rather than a free picker, so the words on them can always be read.
export const COLORS = {
  orange: "#de6a00", red: "#c9211e", coral: "#ff6f52", pink: "#cf2f7b", purple: "#6b3fb8", navy: "#1b2f63", blue: "#1f62c4", sky: "#4fb3e8",
  teal: "#0b7c80", mint: "#3cc9a0", green: "#25803a", lime: "#a6d608", yellow: "#f2b705", black: "#1d2123", white: "#ffffff",
};

export const OPTIONS = {
  color: Object.keys(COLORS).filter((c) => c !== "white"),
  bg: ["light", "dark", "full"],
  pattern: ["none", "stripes", "bars", "checks", "gingham", "dots", "zigzag", "rings", "sunburst"],
  second: ["auto", ...Object.keys(COLORS)],
  shape: ["round", "soft", "square"],
  style: ["raised", "colored", "flat", "outline"],
  wait: ["chase", "fill", "ripples", "sparkle"],
  lights: ["dashes", "dots", "line"],
  font: ["normal", "rounded", "newspaper", "typewriter"],
  talk: ["funny", "dramatic", "football", "plain"],
  motion: ["full", "calm"],
  text: ["normal", "large", "largest"],
};

const system = (query) => !!globalThis.matchMedia?.(query).matches;
// How it looks until someone picks something else.
const START = { color: "orange", bg: "full", pattern: "sunburst", second: "yellow" };

export function readPrefs(saved, lang) {
  const prefs = saved && typeof saved === "object" ? saved : {};
  const picked = Object.fromEntries(Object.entries(OPTIONS).map(([key, all]) => [key, all.includes(prefs[key]) ? prefs[key] : START[key] || all[0]]));
  // The device's own "reduce motion" counts until the person chooses here.
  if (!OPTIONS.motion.includes(prefs.motion)) picked.motion = system("(prefers-reduced-motion: reduce)") ? "calm" : "full";
  return {
    ...picked,
    lang: ["en", "ar"].includes(prefs.lang) ? prefs.lang : lang,
    // The maids who get the next alert.
    chosen: Array.isArray(prefs.chosen) ? prefs.chosen.filter((id) => typeof id === "string").slice(0, 30) : [],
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
const light = (hex) => { const [r, g, b] = rgb(hex).map((v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export function contrast(a, b) {
  const [x, y] = [light(a), light(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
const inkOn = (c) => (contrast(INK, c) >= contrast("#ffffff", c) ? INK : "#ffffff");
// The same color, made darker or lighter until it stands out enough from what's behind it.
function clear(c, behind, ratio) {
  const toward = light(behind) > 0.3 ? "#000000" : "#ffffff";
  let share = 1;
  while (share > 0 && contrast(mix(c, toward, share), behind) < ratio) share -= 0.05;
  return mix(c, toward, Math.max(0, share));
}

// Two solid colors and nothing else, so it needs no picture files. `a` is behind, `b` on top.
function patternOf(kind, a, b) {
  const faint = mix(b, a, 0.5);
  const css = (backgroundImage, backgroundSize = "auto", backgroundPosition = "50% 50%") => ({ backgroundColor: a, backgroundImage, backgroundSize, backgroundPosition });
  return {
    stripes: () => css(`repeating-linear-gradient(45deg, ${a} 0 26px, ${b} 26px 52px)`),
    bars: () => css(`repeating-linear-gradient(90deg, ${a} 0 24px, ${b} 24px 48px)`),
    checks: () => css(`conic-gradient(${b} 25%, ${a} 0 50%, ${b} 0 75%, ${a} 0)`, "72px 72px"),
    gingham: () => css(`conic-gradient(${faint} 25%, ${b} 0 50%, ${faint} 0 75%, ${a} 0)`, "64px 64px"),
    dots: () => css(`radial-gradient(circle, ${b} 11px, transparent 12px), radial-gradient(circle, ${b} 11px, transparent 12px)`, "56px 56px", "0 0, 28px 28px"),
    zigzag: () => css(`linear-gradient(135deg, ${b} 25%, transparent 25%), linear-gradient(225deg, ${b} 25%, transparent 25%), linear-gradient(315deg, ${b} 25%, transparent 25%), linear-gradient(45deg, ${b} 25%, transparent 25%)`, "56px 56px", "-28px 0, -28px 0, 0 0, 0 0"),
    rings: () => css(`repeating-radial-gradient(circle, ${a} 0 26px, ${b} 26px 52px)`),
    sunburst: () => css(`repeating-conic-gradient(${a} 0 12deg, ${b} 12deg 24deg)`),
  }[kind]?.() || null;
}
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
  const on = inkOn(c);
  const bg = office && prefs.bg === "full" ? "light" : prefs.bg;
  const v = bg === "full" ? { paper: c, ink: on, soft: on, off: mix(on, c, 0.38), cap: "#ffffff", capink: INK, edge: mix(c, "#000000", 0.55), go: on, ok: on, bad: on }
    : bg === "dark" ? { paper: "#17191b", ink: "#f3f4f4", soft: "#a9b1b5", off: "#454d51", cap: "#30363a", capink: "#f3f4f4", edge: "#07090a", go: clear(c, "#17191b", 4.7), ok: "#35c06d", bad: "#ff9d92" }
    : { paper: "#e3e5e6", ink: INK, soft: "#4b5357", off: "#b4babd", cap: "#fbfbfb", capink: INK, edge: "#a4abae", go: clear(c, "#e3e5e6", 3.1), ok: "#138a43", bad: "#a30d09" };
  const accent = bg === "dark" ? v.go : c;
  const accentInk = bg === "dark" ? "#17191b" : on;
  if (prefs.style === "colored") Object.assign(v, bg === "full" ? { cap: v.ink, capink: on === INK ? "#ffffff" : INK } : { cap: accent, capink: accentInk, edge: mix(accent, "#000000", 0.6) });
  // The second color of a pattern: the one picked, unless it would vanish into the first.
  const picked = COLORS[prefs.second];
  const second = picked && picked !== v.paper ? picked : bg === "full" ? mix(c, light(c) > 0.25 ? "#000000" : "#ffffff", 0.72) : c;
  return {
    ...v,
    pattern: patternOf(prefs.pattern, v.paper, second),
    css: {
      "--paper": v.paper, "--ink": v.ink, "--ink-soft": v.soft, "--rule": v.off, "--bad": v.bad, "--focus": v.ink,
      "--accent": accent, "--accent-ink": accentInk, "--mark": v.go, "--cap": v.cap, "--cap-ink": v.capink, "--edge": v.edge,
      "--radius": "6px", "--font": FONTS[prefs.font], colorScheme: bg === "dark" ? "dark" : "light",
    },
  };
}
