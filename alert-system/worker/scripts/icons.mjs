// Draws the PNG icons from icons/icon.svg. Needs Playwright; run only when the icon changes.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const { chromium } = createRequire(import.meta.url)("playwright");
const folder = new URL("../public/icons/", import.meta.url).pathname;
const browser = await chromium.launch();
for (const size of [180, 192, 512]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>body{margin:0}svg{display:block}</style>${readFileSync(`${folder}icon.svg`, "utf8")}`);
  await page.screenshot({ path: `${folder}icon-${size}.png` });
}
await browser.close();
