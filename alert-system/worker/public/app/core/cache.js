// What this device remembers so the page opens ready to use: names and settings only.
// The sign-in itself is a cookie that page code can't read.
const FAMILY = "edith.family";
const LOOK = "edith.look";

const read = (key) => {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
};
const write = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private window or full */ }
};

export const cache = {
  read: () => read(FAMILY),
  write: (family) => write(FAMILY, family),
  readLook: () => read(LOOK),
  writeLook: (prefs) => write(LOOK, prefs),
  clear() {
    try { localStorage.removeItem(FAMILY); } catch { /* nothing to clear */ }
  },
};
