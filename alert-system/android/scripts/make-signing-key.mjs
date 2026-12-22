// Makes the app's permanent signing key on YOUR computer. Run it once, ever:
//
//   node alert-system/android/scripts/make-signing-key.mjs
//
// The key goes in a folder in your home directory, never in this repo. It is then
// copied to your clipboard so you can paste it into GitHub. Nothing secret is printed.
// The only thing written to the repo is the certificate fingerprint, which is public.
import { execFileSync, spawnSync } from "node:child_process";
import { createHash, randomBytes, X509Certificate } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";

const folder = process.env.EDITH_KEY_FOLDER || join(homedir(), "EdithAlert-signing-key");
const p12 = join(folder, "edith-signing.p12");
// Named after the GitHub secrets they go into, so they can also be pasted from Notepad.
const passwordFile = join(folder, "SIGNING_PASSWORD.txt");
const keyTextFile = join(folder, "SIGNING_KEYSTORE_B64.txt");
const pinFile = fileURLToPath(new URL("../signing-cert.sha256", import.meta.url));

function findOpenssl() {
  // Git for Windows ships openssl but doesn't put it on the PATH.
  const candidates = [
    "openssl",
    "C:\\Program Files\\Git\\usr\\bin\\openssl.exe",
    "C:\\Program Files\\Git\\mingw64\\bin\\openssl.exe",
    join(process.env.LOCALAPPDATA || "", "Programs\\Git\\usr\\bin\\openssl.exe"),
  ];
  const found = candidates.find((c) => spawnSync(c, ["version"], { stdio: "ignore" }).status === 0);
  if (!found) {
    console.error("Can't find openssl. It comes with Git for Windows: https://git-scm.com/download/win");
    process.exit(1);
  }
  return found;
}

function toClipboard(text) {
  const tools = process.platform === "win32" ? [["clip"]]
    : process.platform === "darwin" ? [["pbcopy"]]
    : [["wl-copy"], ["xclip", "-selection", "clipboard"]];
  return tools.some(([cmd, ...args]) => spawnSync(cmd, args, { input: text }).status === 0);
}

if (existsSync(p12)) {
  console.log(`You already have a signing key in ${folder}`);
  console.log("Keeping it. A new one would mean reinstalling the app on every phone.\n");
} else {
  const openssl = findOpenssl();
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const password = randomBytes(24).toString("base64url");
  const key = join(folder, "key.tmp.pem");
  const cert = join(folder, "cert.tmp.pem");
  const config = join(folder, "openssl.tmp.cnf");
  try {
    // Its own config file, because Git for Windows' openssl often can't find the default one.
    writeFileSync(config, "[req]\ndistinguished_name=dn\nprompt=no\n[dn]\nCN=Edith Alert\n");
    const run = (args) => execFileSync(openssl, args, {
      stdio: ["ignore", "ignore", "pipe"], env: { ...process.env, EDITH_P12_PASS: password },
    });
    run(["req", "-x509", "-newkey", "rsa:3072", "-sha256", "-days", "14600", "-nodes",
      "-config", config, "-keyout", key, "-out", cert]);
    run(["pkcs12", "-export", "-inkey", key, "-in", cert, "-name", "edith",
      "-out", p12, "-passout", "env:EDITH_P12_PASS"]);
    writeFileSync(passwordFile, password, { mode: 0o600 });
    writeFileSync(keyTextFile, readFileSync(p12).toString("base64"), { mode: 0o600 });
    const der = new X509Certificate(readFileSync(cert)).raw;
    writeFileSync(join(folder, "fingerprint.txt"), createHash("sha256").update(der).digest("hex") + "\n");
  } finally {
    for (const f of [key, cert, config]) rmSync(f, { force: true });
  }
  console.log(`Made your signing key in ${folder}`);
}
writeFileSync(pinFile, readFileSync(join(folder, "fingerprint.txt")));

console.log(`
BACK UP THAT FOLDER NOW, for example to a USB stick or a password manager.
GitHub never shows a secret again after you save it. If you lose this folder and
GitHub's copy, every phone needs a reinstall.

Next, open: GitHub > your repo > Settings > Secrets and variables > Actions > New repository secret
`);

const ask = process.stdin.isTTY ? createInterface({ input: process.stdin, output: process.stdout }) : null;
for (const [name, file] of [["SIGNING_KEYSTORE_B64", keyTextFile], ["SIGNING_PASSWORD", passwordFile]]) {
  if (ask && toClipboard(readFileSync(file, "utf8").trim())) {
    await ask.question(`Copied. Name it ${name}, paste the value, save it, then press Enter here.`);
  } else {
    console.log(`Add a secret named ${name}. Copy its value from ${file}`);
  }
}
if (ask) {
  toClipboard(" ");
  ask.close();
}
console.log(`
Last step, save the public fingerprint in the repo:
  git add alert-system/android/signing-cert.sha256
  git commit -m "Pin the permanent signing certificate"
  git push`);
