import fs from "node:fs";
import { chromium } from "playwright";

export function findBrowser() {
  let playwrightBin;
  try {
    playwrightBin = chromium.executablePath();
  } catch {
    playwrightBin = "";
  }
  const candidates = [
    process.env.CHROME_BIN,
    process.env.CHROME_PATH,
    playwrightBin,
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser"
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error("No Chromium/Chrome binary found. Run 'npx playwright install chromium' or set CHROME_BIN.");
}
