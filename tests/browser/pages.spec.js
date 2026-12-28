/* Every page opens without errors or missing files and fits the screen. */
"use strict";
const { test, expect, PUBLIC, VIEWS } = require("./fixtures");

async function opens(page, path, problems) {
  await page.goto(path);
  await expect(page.locator("h1:visible").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(problems).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), "sideways scrolling").toBeLessThanOrEqual(1);
}

for (const path of PUBLIC) test(`visitor: ${path}`, async ({ page, problems }) => opens(page, path, problems));

for (const role of ["advertiser", "partner"]) {
  test.describe(role, () => {
    test.use({ role });
    for (const path of VIEWS) test(`${role}: ${path}`, async ({ page, problems }) => opens(page, path, problems));
  });
}

test("an unknown address shows the not-found page with working styles", async ({ page }) => {
  const response = await page.goto("no-such-page.html");
  expect(response.status()).toBe(404);
  await expect(page.locator("h1")).toHaveText("This page is not here");
  expect(await page.evaluate(() => [...document.styleSheets].every((s) => s.cssRules.length > 0))).toBe(true);
});
