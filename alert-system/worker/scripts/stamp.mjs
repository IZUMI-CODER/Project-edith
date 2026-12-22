// Writes the list of site files, and a version made from their contents, into public/sw.js.
// wrangler runs this before every deploy and dev start; the tests fail if it's stale.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../public/", import.meta.url));

export function stamped() {
  const names = readdirSync(root, { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
    .map((f) => `${f.parentPath}/${f.name}`.replaceAll("\\", "/").slice(root.replaceAll("\\", "/").length).replace(/^\//, ""))
    .filter((f) => !/^(_headers|sw\.js|demo\.html|app\/demo\.(js|css)|app\/core\/demo\.js)$|LICENSE/.test(f)).sort();
  const hash = createHash("sha256");
  // Line endings differ between Windows and Linux checkouts; that isn't a change.
  for (const name of names) hash.update(name).update(/\.(woff2|png)$/.test(name) ? readFileSync(root + name) : readFileSync(root + name, "utf8").replaceAll("\r\n", "\n"));
  const paths = names.map((n) => `/${n.replace(/^index\.html$/, "").replace(/\.html$/, "")}`);
  return readFileSync(`${root}sw.js`, "utf8").replaceAll("\r\n", "\n")
    .replace(/const VERSION = .*;/, `const VERSION = "${hash.digest("hex").slice(0, 16)}";`)
    .replace(/const FILES = \[[^\]]*\];/, `const FILES = ${JSON.stringify(paths, null, 2)};`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(`${root}sw.js`, stamped());
