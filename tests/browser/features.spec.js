/* More of what already works: studio, basket, settings, menu and the signed-in screens. */
"use strict";
const fs = require("node:fs");
const { test, expect } = require("./fixtures");

test("the studio saves a draft and downloads a picture", async ({ page }) => {
  await page.goto("studio.html");
  await page.fill("#sHead", "Draft under test");
  await page.click("#sSave");
  await expect(page.locator("#sDrafts li")).toHaveCount(1);
  await page.reload();
  await expect(page.locator("#sDrafts")).toContainText("Draft under test");
  const [download] = await Promise.all([page.waitForEvent("download"), page.click("#sExport")]);
  expect(download.suggestedFilename()).toBe("nightsky-billboard.png");
  expect(fs.statSync(await download.path()).size).toBeGreaterThan(1000);
});

test("a placement added to the basket stays there", async ({ page }) => {
  await page.goto("market.html");
  await page.getByRole("button", { name: "Add to basket" }).first().click();
  const basket = () => page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("ns-basket") || "{}")).length);
  await expect.poll(basket).toBe(1);
  await page.reload();
  expect(await basket()).toBe(1);
});

test("the theme chosen in Settings is applied and kept", async ({ page }) => {
  await page.goto("index.html");
  const theme = () => page.evaluate(() => [document.documentElement.dataset.theme || "", getComputedStyle(document.body).backgroundColor]);
  const before = await theme();
  await page.click("#settingsBtn");
  await page.getByLabel("Appearance").selectOption(before[0] === "light" ? "dark" : "light");
  const after = await theme();
  expect(after[1]).not.toBe(before[1]);
  await page.reload();
  expect(await theme()).toEqual(after);
});

test.describe("narrow screen", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the menu button opens the navigation", async ({ page }) => {
    await page.goto("index.html");
    await expect(page.locator("#menu a[href='market.html']")).toBeHidden();
    await page.click("#menuBtn");
    await page.locator("#menu a[href='market.html']").click();
    await expect(page).toHaveURL(/market\.html/);
  });
});

test.describe("signed in as an advertiser", () => {
  test.use({ role: "advertiser" });

  test("the order and its action are listed", async ({ page }) => {
    await page.goto("live.html#orders");
    await expect(page.locator("main")).toContainText("Test screen, quantity 1");
    await expect(page.getByRole("button", { name: "Cancel" })).toBeVisible();
  });

  test("analytics shows the imported figures", async ({ page }) => {
    await page.goto("live.html#statistics");
    await expect(page.locator("main")).toContainText("Impressions");
    await expect(page.locator("main")).toContainText("Google Ads");
  });

  test("the profile form is filled with the saved name", async ({ page }) => {
    await page.goto("live.html#profile");
    await expect(page.locator("#pname")).toHaveValue("Test user");
  });
});
