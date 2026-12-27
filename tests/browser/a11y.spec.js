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
