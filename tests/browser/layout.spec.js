/* Layout guards: the home menu fits, no page scrolls sideways, and pages do not jump while loading. */
"use strict";
const { test, expect, PUBLIC, VIEWS } = require("./fixtures");

const WIDTHS = [320, 375, 390, 768, 1024, 1280, 1440, 1920];
const LANGS = ["en", "uz", "ru"];
const WIDE_FONT = "*{font-family:'DejaVu Sans' !important}"; /* wider than the web font */
const useLanguage = (page, lang) => page.addInitScript((l) => localStorage.setItem("ns-lang", l), lang);
const height = (width) => (width < 700 ? 823 : 900);

/* Visible header items that stick out of the screen, overlap a neighbour or break a label. */
function headerProblems() {
  const items = [...document.querySelectorAll(".bar > .brand, .bar > button, #menu > *")]
    .filter((n) => getComputedStyle(n).visibility !== "hidden" && n.getClientRects().length)
    .map((n) => ({ name: n.textContent.trim(), box: n.getBoundingClientRect(), node: n }));
  const found = [];
  const wide = document.documentElement.clientWidth;
  items.forEach((a, i) => {
    if (a.box.left < -0.5 || a.box.right > wide + 0.5) found.push(`${a.name} is cut off`);
    const range = document.createRange();
    range.selectNodeContents(a.node);
    if (new Set([...range.getClientRects()].map((r) => Math.round(r.top / 8))).size > 1) found.push(`${a.name} breaks onto two lines`);
    items.slice(i + 1).forEach((b) => {
      if (a.box.left < b.box.right - 1 && b.box.left < a.box.right - 1 && a.box.top < b.box.bottom - 1 && b.box.top < a.box.bottom - 1) {
        found.push(`${a.name} overlaps ${b.name}`);
      }
    });
  });
  return found;
}

for (const lang of LANGS) {
  test(`home menu fits at every width: ${lang}`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ reducedMotion: "reduce" }); /* the moving street must not delay the clicks */
    await useLanguage(page, lang);
    await page.goto("index.html");
    for (const font of ["", WIDE_FONT]) {
      if (font) await page.addStyleTag({ content: font });
      for (const width of [...WIDTHS, 1180, 1181, 1599, 1600]) {
        await page.setViewportSize({ width, height: height(width) });
        const where = `${width}px, ${font ? "wide" : "normal"} font`;
        const toggle = page.locator("#menuBtn");
        const drawer = await toggle.isVisible();
        if (drawer) await toggle.click();
        await expect(page.locator("#signupLink"), where).toBeInViewport();
        expect(await page.evaluate(headerProblems), where).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), where).toBeLessThanOrEqual(0);
        if (drawer) await toggle.click();
      }
    }
  });
}

test("every link in the closed-up menu can be reached on a short screen", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto("index.html");
  await page.locator("#menuBtn").click();
  await page.locator("#signupLink").scrollIntoViewIfNeeded();
  await expect(page.locator("#signupLink")).toBeInViewport();
});

for (const role of [null, "advertiser"]) {
  test.describe(role || "visitor", () => {
    test.use({ role });
    for (const lang of LANGS) {
      test(`no sideways scroll: ${lang}`, async ({ page }) => {
        await useLanguage(page, lang);
        const found = [];
        for (const path of role ? VIEWS : PUBLIC) {
          await page.goto(path);
          await page.waitForLoadState("networkidle");
          for (const width of WIDTHS) {
            await page.setViewportSize({ width, height: height(width) });
            const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
            if (over > 0) found.push(`${path} at ${width}px: ${over}px too wide`);
          }
        }
        expect(found).toEqual([]);
      });
    }
  });
}

/* Scripts are slowed down so that the first paint happens before they have all run, as on a slow line. */
for (const name of ["index", "campaigns", "market", "map", "studio", "info", "live"]) {
  for (const [lang, wide] of [...LANGS.map((l) => [l, false]), ["en", true]]) {
    test(`stays still while loading: ${name}.html, ${lang}${wide ? ", wide font" : ""}`, async ({ context, page }) => {
      await useLanguage(page, lang);
      await context.route("**/js/**", async (route) => {
        await new Promise((r) => setTimeout(r, 60));
        await route.fallback();
      });
      if (wide) {
        await context.route("**/css/*.css*", async (route) => {
          const response = await route.fetch();
          await route.fulfill({ response, body: (await response.text()) + WIDE_FONT });
        });
      }
      await page.addInitScript(() => {
        window.shift = 0;
        window.moved = []; /* what jumped, so that a failure on a slower machine can be understood */
        const box = (r) => [r.x, r.y, r.width, r.height].map(Math.round).join(",");
        new PerformanceObserver((list) => list.getEntries().forEach((e) => {
          if (e.hadRecentInput) return;
          window.shift += e.value;
          for (const { node, previousRect, currentRect } of e.sources) {
            const el = node && (node.nodeType === 1 ? node : node.parentElement);
            window.moved.push(`${el ? `${el.tagName} ${el.id} ${el.className}` : "?"}: ${box(previousRect)} -> ${box(currentRect)}`);
          }
        })).observe({ type: "layout-shift", buffered: true });
      });
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: height(width) });
        await page.goto(`${name}.html`);
        await page.waitForLoadState("networkidle");
        const { shift, moved } = await page.evaluate(() => ({ shift: window.shift, moved: window.moved.concat(
          performance.getEntriesByType("paint").map((p) => `${p.name} at ${Math.round(p.startTime)}`),
          performance.getEntriesByType("resource").filter((r) => /\.(js|css|woff2)/.test(r.name)).map((r) => `${r.name.split("/").pop()} done ${Math.round(r.responseEnd)}`)) }));
        expect(shift, `layout shift at ${width}px\n${moved.join("\n")}`).toBeLessThanOrEqual(0.1);
      }
    });
  }
}

/* A web font that arrives late must not move the text. Inter is served by the site itself, with
   font-display: optional. Studio also offers Google fonts for the ad being designed. */
for (const name of ["index", "campaigns", "market", "map", "studio", "info", "live"]) {
  test(`${name}.html does not swap fonts after painting`, async ({ page }) => {
    await page.goto(`${name}.html`);
    await expect(page.locator('link[rel="preload"][as="font"][href*="inter-latin-wght"]')).toHaveCount(1);
    const faces = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].filter((f) => f.family.replace(/"/g, "") === "Inter").map((f) => f.display);
    });
    expect(faces.length).toBe(3);
    expect(faces.filter((d) => d !== "optional")).toEqual([]);
    for (const link of await page.locator('link[href*="fonts.googleapis.com/css2"]').all())
      await expect(link).toHaveAttribute("href", /display=optional/);
  });
}
