// What this device remembers so the page opens ready to use: names and settings only.
// The sign-in itself is a cookie that page code can't read.
const FAMILY = "edith.family";
const LOOK = "edith.look";
const DONE = "edith.done";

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
  // Alerts someone pressed Done on, so opening the site again goes straight to the phones.
  readDone: () => read(DONE) || [],
  writeDone: (ids) => write(DONE, ids.slice(-10)),
  // Signing out leaves only the language behind. When someone chose to sign out, what the
  // first version of the site kept goes too, password included.
  clear(onPurpose) {
    const { lang } = read(LOOK) || {};
    try {
      localStorage.removeItem(FAMILY);
      localStorage.removeItem(DONE);
      if (onPurpose) for (const key of ["edith.password", "edith.sender", "edith.phones"]) localStorage.removeItem(key);
    } catch { /* nothing to clear */ }
    write(LOOK, { lang });
  },
};
