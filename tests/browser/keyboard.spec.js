/* Using the site without a mouse, and the other things an automatic scan cannot see. */
"use strict";
const { test, expect } = require("./fixtures");

const phone = { width: 390, height: 823 };
const desktop = { width: 1280, height: 800 };
const focused = (page) => page.evaluate(() => (document.activeElement.textContent || "").trim());
test.beforeEach(async ({ page }) => page.emulateMedia({ reducedMotion: "reduce" }));

test("the side menu takes the keyboard, keeps it and gives it back", async ({ page }) => {
  await page.setViewportSize(phone);
  await page.goto("campaigns.html");
  const toggle = page.locator(".side-toggle");
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".side-close")).toBeFocused();
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => !!document.activeElement.closest("#side") || document.activeElement === document.body), "focus left the open menu").toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("#main")).not.toHaveAttribute("inert", "");
});

test("widening the window closes the side menu and frees the page", async ({ page }) => {
  await page.setViewportSize(phone);
  await page.goto("studio.html");
  await page.locator(".side-toggle").click();
  await page.setViewportSize(desktop);
  await expect(page.locator("#main")).not.toHaveAttribute("inert", "");
});

test("the first Tab stop is a link that skips the menu", async ({ page }) => {
  await page.setViewportSize(desktop);
  await page.goto("campaigns.html");
  await page.keyboard.press("Tab");
  await expect(page.locator(".skip-link")).toBeFocused();
  await expect(page.locator(".skip-link")).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();
});

test("the skip link does not change which screen is shown", async ({ page }) => {
  await page.setViewportSize(desktop);
  await page.goto("info.html#faq");
  await page.locator(".skip-link").press("Enter");
  await expect(page.locator("#main")).toBeFocused();
  expect(new URL(page.url()).hash).toBe("#faq");
});

test("home menu: focus moves in, and Escape returns it", async ({ page }) => {
  await page.setViewportSize(phone);
  await page.goto("index.html");
  await page.locator("#menuBtn").focus();
  await page.keyboard.press("Enter");
  expect(await page.evaluate(() => !!document.activeElement.closest("#menu"))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.locator("#menuBtn")).toBeFocused();
});

test("settings: Escape returns focus to its button", async ({ page }) => {
  await page.goto("map.html");
  await page.locator("#settingsBtn").click();
  await page.locator("#settingsPanel select").first().focus();
  await page.keyboard.press("Escape");
  await expect(page.locator("#settingsBtn")).toBeFocused();
});

test("each placement card has one link, named after the placement", async ({ page }) => {
  await page.goto("market.html");
  const card = page.locator("#grid .product").first();
  await expect(card.getByRole("link")).toHaveCount(1);
  const name = await card.getByRole("heading").textContent();
  await expect(card.getByRole("link", { name })).toHaveCount(1);
  await expect(card.getByRole("button", { name: "Add to basket" })).toHaveAccessibleDescription(name);
  await card.getByRole("link").press("Enter");
  await expect(page.locator("#detail")).toBeVisible();
});

test("basket dialog: named, holds the keyboard and closes with Escape", async ({ page }) => {
  await page.goto("market.html");
  await page.locator("#basketBtn").click();
  await expect(page.getByRole("dialog", { name: "Your basket" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#drawer")).toBeHidden();
  await expect(page.locator("#basketBtn")).toBeFocused();
});

test("studio text can be moved without dragging", async ({ page }) => {
  await page.goto("studio.html");
  const picture = () => page.locator("#sCanvas").evaluate((c) => c.toDataURL());
  await page.waitForLoadState("networkidle");
  const before = await picture();
  await page.getByRole("button", { name: "Move down" }).press("Enter");
  expect(await picture()).not.toBe(before);
});

test("the moving street can be stopped", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("index.html");
  const button = page.getByRole("button", { name: "Pause animation" });
  await button.press("Enter");
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#street .bus")).toHaveCSS("animation-play-state", "paused");
});

/* Contrast of the focus ring against what is behind the control, at least 3 to 1. */
for (const theme of ["dark", "light"]) {
  for (const path of ["index.html", "campaigns.html", "market.html", "info.html#faq", "live.html"]) {
    test(`every stop shows a clear focus ring: ${theme} ${path}`, async ({ page }) => {
      await page.setViewportSize(desktop);
      await page.addInitScript((t) => localStorage.setItem("ns-theme", t), theme);
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const weak = new Set();
      let stops = 0;
      for (let i = 0; i < 60; i++) {
        await page.keyboard.press("Tab");
        const ring = await page.evaluate(() => {
          const a = document.activeElement;
          if (!a || a === document.body) return null;
          const rgb = (c) => (c.match(/[\d.]+/g) || []).map(Number);
          const light = (c) => rgb(c).slice(0, 3).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
            .reduce((sum, v, n) => sum + v * [0.2126, 0.7152, 0.0722][n], 0);
          /* The first solid colour behind the control, where the ring is drawn. */
          let back = null;
          for (let n = a.parentElement; n && !back; n = n.parentElement) {
            const c = rgb(getComputedStyle(n).backgroundColor);
            if (c.length === 3 || c[3] > 0.6) back = getComputedStyle(n).backgroundColor;
          }
          const style = getComputedStyle(a);
          const [hi, lo] = [light(style.outlineColor), light(back || getComputedStyle(document.body).backgroundColor)].sort((x, y) => y - x);
          return { name: `${a.tagName} ${a.id} ${a.textContent.trim().slice(0, 25)}`, shown: style.outlineStyle !== "none", ratio: (hi + 0.05) / (lo + 0.05) };
        });
        if (!ring) continue;
        stops++;
        if (!ring.shown || ring.ratio < 3) weak.add(`${ring.name}: ${ring.shown ? ring.ratio.toFixed(1) : "no ring"}`);
      }
      expect(stops).toBeGreaterThan(0);
      expect([...weak]).toEqual([]);
    });
  }
}
