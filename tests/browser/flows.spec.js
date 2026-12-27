/* The main things a visitor can do. */
"use strict";
const { test, expect } = require("./fixtures");

test("the headline typed on the home page appears on the street", async ({ page }) => {
  await page.goto("index.html");
  await page.fill("#headline", "Audit coffee");
  await expect(page.locator(".spot.billboard .ad")).toHaveText("Audit coffee");
});

test("practice campaigns check the form and remember progress", async ({ page }) => {
  await page.goto("campaigns.html");
  await page.getByRole("button", { name: "Launch campaign" }).click();
  await expect(page.getByText("Add a name, pick at least one platform")).toBeVisible();
  const day = async () => Number((await page.getByText(/Practice day \d+/).innerText()).match(/\d+/)[0]);
  const before = await day();
  await page.getByRole("button", { name: "Run one day" }).click();
  await expect.poll(day).toBe(before + 1);
  await page.reload();
  expect(await day()).toBe(before + 1);
});

test("placements can be searched", async ({ page }) => {
  await page.goto("market.html");
  await page.locator("input[type=search]").fill("radio");
  await expect(page.getByRole("heading", { level: 3, name: "Morning radio minute" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name: "Lifestyle story" })).toBeHidden();
});

test("the map can be filtered by channel", async ({ page }) => {
  await page.goto("map.html");
  const found = async () => Number((await page.getByText(/\d+ found/).innerText()).match(/\d+/)[0]);
  const all = await found();
  await page.getByLabel("Channel").selectOption({ index: 1 });
  await expect.poll(found).toBeLessThan(all);
});

test("a wrong password shows the reason", async ({ page }) => {
  await page.goto("live.html");
  await page.getByLabel("Email").fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("wrong-password");
  await page.locator("#login").click();
  await expect(page.locator("#message")).toHaveText("Invalid login credentials");
});

for (const lang of ["uz", "ru"]) {
  test(`the ${lang} language is applied and kept`, async ({ page }) => {
    await page.goto("index.html");
    const english = await page.locator("h1").innerText();
    await page.evaluate((l) => localStorage.setItem("ns-lang", l), lang);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(page.locator("h1")).not.toHaveText(english);
  });
}

test("the first Tab press offers to skip to the content", async ({ page }) => {
  await page.goto("index.html");
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus")).toHaveText("Skip to content");
});
