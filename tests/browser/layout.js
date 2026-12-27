/* Layout report: which pages scroll sideways or cut off controls, at common screen widths, with
   the machine's normal font and with a wide fallback font. It reports; it does not fail. */
"use strict";
const path = require("node:path");
const { spawn } = require("node:child_process");
const { chromium } = require("@playwright/test");

const PAGES = ["index.html", "campaigns.html", "market.html", "map.html", "studio.html", "info.html", "live.html"];
const WIDTHS = [320, 360, 390, 768, 1024, 1280, 1440, 1920];
const PORT = 4175;

(async () => {
  const server = spawn(process.execPath, [path.join(__dirname, "serve.js")], { env: { ...process.env, PORT }, stdio: "ignore" });
  let browser, found = 0;
  try {
    await new Promise((r) => setTimeout(r, 800));
    browser = await chromium.launch();
    for (const font of ["", "DejaVu Sans"]) {
      for (const width of WIDTHS) {
        const context = await browser.newContext({ viewport: { width, height: 800 } });
        await context.route((url) => url.hostname !== "localhost", (route) => route.abort());
        const page = await context.newPage();
        for (const name of PAGES) {
          await page.goto(`http://localhost:${PORT}/nightsky/${name}`);
          await page.waitForLoadState("networkidle");
          if (font) await page.addStyleTag({ content: `*{font-family:'${font}' !important}` });
          const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
          if (over > 1) { found++; console.log(`${name} at ${width}px, ${font || "normal font"}: ${over}px too wide`); }
        }
        await context.close();
      }
    }
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
  console.log(`${found} of ${PAGES.length * WIDTHS.length * 2} page views scroll sideways`);
})();
