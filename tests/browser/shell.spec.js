/* Sidebar shell: responsive focus and collapse control. */
"use strict";
const { test, expect } = require("./fixtures");

test("desktop sidebar control names its next action", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript(() => localStorage.setItem("ns-side", "wide"));
  await page.goto("campaigns.html");
  const fold = page.locator(".side-fold");
  await expect(fold).toHaveText("Collapse menu");
  await fold.click();
  await expect(fold).toHaveText("Expand menu");
  await expect(fold).toHaveAttribute("aria-pressed", "true");
  await fold.click();
  await expect(fold).toHaveText("Collapse menu");
  await expect(fold).toHaveAttribute("aria-pressed", "false");
});

test("resizing an open drawer to desktop keeps keyboard focus in navigation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 823 });
  await page.goto("campaigns.html");
  await page.locator(".side-toggle").click();
  await expect(page.locator(".side-close")).toBeFocused();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator("#side nav a[aria-current=page]")).toBeFocused();
  await expect(page.locator("#main")).not.toHaveAttribute("inert", "");
});
