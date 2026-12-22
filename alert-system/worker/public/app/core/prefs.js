// How one person likes it. Saved with their sign-in, so it follows them between devices.
// Each interface keeps its own accent, sizes and hand; names and messages are shared.

export const FACES = ["household", "panel", "plain", "night"];

// Fixed choices rather than a free color picker: each has been checked for contrast on its
// interface, and none can be mistaken for the emergency red or the test yellow.
export const ACCENTS = {
  household: ["spruce", "navy", "plum", "slate", "olive"],
  panel: ["blue", "green", "violet", "brown", "graphite"],
  plain: ["road", "motorway", "heritage", "black"],
  night: ["amber", "rust", "moss", "steel"],
};

export const SIZES = ["normal", "large", "largest"];

export function readPrefs(saved, lang) {
  const prefs = saved && typeof saved === "object" ? saved : {};
  const face = FACES.includes(prefs.face) ? prefs.face : "household";
  const looks = Object.fromEntries(FACES.map((f) => {
    const look = prefs.looks?.[f] || {};
    return [f, {
      accent: ACCENTS[f].includes(look.accent) ? look.accent : ACCENTS[f][0],
      text: SIZES.includes(look.text) ? look.text : "normal",
      buttons: SIZES.includes(look.buttons) ? look.buttons : "normal",
      hand: look.hand === "left" ? "left" : "right",
    }];
  }));
  return {
    face, looks,
    lang: ["en", "ar"].includes(prefs.lang) ? prefs.lang : lang,
    order: Array.isArray(prefs.order) ? prefs.order : [],
    quick: Array.isArray(prefs.quick) ? prefs.quick.filter((q) => typeof q === "string" && q.trim()).slice(0, 8) : null,
  };
}

export function inOrder(phones, order) {
  const place = (p) => { const i = order.indexOf(p.id); return i < 0 ? order.length : i; };
  return [...phones].sort((a, b) => place(a) - place(b));
}
