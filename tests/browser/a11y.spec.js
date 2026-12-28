/* axe-core on every page, in both themes. No rule is switched off and no element is excluded. */
"use strict";
const { default: AxeBuilder } = require("@axe-core/playwright");
const { test, expect, PUBLIC, VIEWS } = require("./fixtures");

async function scan(page, path, theme) {
  await page.addInitScript((t) => localStorage.setItem("ns-theme", t), theme);
  await page.goto(path);
  await expect(page.locator("h1:visible").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.impact} ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")}`)).toEqual([]);
}

for (const theme of ["dark", "light"]) {
  for (const path of PUBLIC) test(`${theme} visitor: ${path}`, async ({ page }) => scan(page, path, theme));
  test.describe("signed in", () => {
    test.use({ role: "advertiser" });
    for (const path of VIEWS) test(`${theme} advertiser: ${path}`, async ({ page }) => scan(page, path, theme));
  });
}

/* WCAG 2.2 adds a minimum size for pointer targets, which axe leaves off unless asked. */
async function strict(page) {
  await page.waitForLoadState("networkidle");
  const { violations } = await new AxeBuilder({ page }).options({ rules: { "target-size": { enabled: true } } }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")}`)).toEqual([]);
}

for (const lang of ["uz", "ru"]) {
  for (const path of ["index.html", "campaigns.html", "market.html", "map.html", "studio.html", "info.html#faq", "live.html", "404.html"]) {
    test(`${lang} with target sizes: ${path}`, async ({ page }) => {
      await page.addInitScript((l) => localStorage.setItem("ns-lang", l), lang);
      await page.goto(path);
      await strict(page);
    });
  }
}

/* Panels and dialogs that are closed when a page loads. */
const OPENED = [
  ["settings", "index.html", "#settingsBtn", "#settingsPanel"],
  ["connect AI", "campaigns.html", "#aiSetup", "dialog.myai"],
  ["basket", "market.html", "#basketBtn", "#drawer"],
  ["quick view", "market.html", ".product .actions button:nth-child(2)", "#quick"],
];
for (const theme of ["dark", "light"]) {
  for (const [name, path, opener, panel] of OPENED) {
    test(`${theme} opened ${name}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.addInitScript((t) => localStorage.setItem("ns-theme", t), theme);
      await page.goto(path);
      await page.locator(opener).first().click();
      await expect(page.locator(panel)).toBeVisible();
      await strict(page);
    });
  }
}
