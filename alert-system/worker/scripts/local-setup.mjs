// Gets the site ready to run on your own computer: writes .dev.vars, which stays local.
//
//   npm run setup-local                              pages, sign-in and direct alerts
//   npm run setup-local -- path/to/firebase-key.json also Google push, to REAL phones
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";

const devVars = fileURLToPath(new URL("../.dev.vars", import.meta.url));
const lines = existsSync(devVars) ? readFileSync(devVars, "utf8").split(/\r?\n/).filter(Boolean) : [];
// Keep an existing CODE_SECRET: families made on this computer depend on it.
if (!lines.some((l) => l.startsWith("CODE_SECRET="))) lines.push(`CODE_SECRET=${randomBytes(24).toString("base64url")}`);

const path = process.argv[2];
if (path) {
  const account = JSON.parse(readFileSync(path, "utf8"));
  if (!account.client_email || !account.private_key || !account.project_id) {
    console.error(`${path} isn't a Firebase service-account key.`);
    process.exit(1);
  }
  const kept = lines.filter((l) => !l.startsWith("FCM_SERVICE_ACCOUNT="));
  // Single quotes keep the private key's \n escapes intact for JSON.parse.
  lines.splice(0, lines.length, ...kept, `FCM_SERVICE_ACCOUNT='${JSON.stringify(account)}'`);
}
writeFileSync(devVars, lines.join("\n") + "\n", { mode: 0o600 });
console.log("Ready. Now run: npm run dev   and open http://localhost:8787");
