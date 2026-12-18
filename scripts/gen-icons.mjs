// Rasterises public/icons/*.svg into the PNG sizes the manifest and iOS need.
import { chromium } from "@playwright/test";
import { readFileSync, existsSync } from "node:fs";

const exe = process.env.PW_CHROMIUM_PATH ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch(existsSync(exe) ? { executablePath: exe } : {});
const page = await browser.newPage();
const jobs = [
  ["icon.svg", "icon-192.png", 192],
  ["icon.svg", "icon-512.png", 512],
  ["maskable.svg", "maskable-512.png", 512],
  ["icon.svg", "apple-touch-icon.png", 180],
  ["icon.svg", "favicon-32.png", 32],
];
for (const [src, out, size] of jobs) {
  const svg = readFileSync(`public/icons/${src}`, "utf8");
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<html><body style="margin:0;background:transparent">${svg.replace("<svg ", `<svg width="${size}" height="${size}" `)}</body></html>`,
  );
  await page.locator("svg").screenshot({ path: `public/icons/${out}`, omitBackground: true });
  console.log("wrote", out);
}
await browser.close();
