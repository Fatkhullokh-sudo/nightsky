// The campaigns table: search, filters and the existing actions.
const { test, expect } = require("./fixtures");

test("search, filter and clear the campaigns table", async ({ page }) => {
  await page.goto("campaigns.html");
  const box = page.locator("#campaigns");
  await expect(box.getByText("Coffee shop opening")).toBeVisible();
  await page.locator("#fSearch").fill("zzz");
  await expect(box.getByText("No campaigns match these filters.")).toBeVisible();
  await box.getByRole("button", { name: "Clear filters" }).click();
  await page.locator("#fStatus").selectOption("off");
  await expect(page.locator("#shown")).toHaveText("0 / 1");
  await page.locator("#fStatus").selectOption("on");
  await box.getByRole("button", { name: "Pause" }).click();
  await expect(page.locator("#shown")).toHaveText("0 / 1");
});

test("details open with per-platform switches", async ({ page }) => {
  await page.goto("campaigns.html");
  await page.locator("#campaigns").getByRole("button", { name: "Details" }).click();
  await expect(page.getByRole("checkbox", { name: "Meta Ads running" })).toBeChecked();
  await expect(page.getByRole("button", { name: "Delete" })).toBeVisible();
});
