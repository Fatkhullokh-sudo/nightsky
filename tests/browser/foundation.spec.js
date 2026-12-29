/* Design foundation: one theme and one language on every page and in every tab. */
"use strict";
const { test, expect, PUBLIC, VIEWS } = require("./fixtures.js");

const ALL = [...PUBLIC, "404.html"];
const theme = (page) => page.evaluate(() => document.documentElement.dataset.theme);
const tokens = (page) => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--bg").trim());
const BG = { light: "#F6F7FB", dark: "#0B1020" };

async function expectTheme(page, name, where) {
  await expect.poll(() => theme(page), { message: `theme on ${where}` }).toBe(name);
  expect((await tokens(page)).toUpperCase(), `tokens on ${where}`).toBe(BG[name]);
}

for (const scheme of ["light", "dark"]) {
  test(`every page follows a ${scheme} device when nothing is chosen`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    for (const path of ALL) {
      await page.goto(path);
      await expectTheme(page, scheme, path);
    }
  });

  const chosen = scheme === "light" ? "dark" : "light";
  test(`a stored ${chosen} choice wins over a ${scheme} device on every page`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.addInitScript((mode) => localStorage.setItem("ns-theme", mode), chosen);
    for (const path of ALL) {
      await page.goto(path);
      await expectTheme(page, chosen, path);
    }
  });
}

test("System changes with the device while the page is open", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("campaigns.html");
  for (const scheme of ["dark", "light"]) {
    await page.emulateMedia({ colorScheme: scheme });
    await expectTheme(page, scheme, "campaigns.html");
  }
});

test("a theme chosen in one tab reaches the other tabs", async ({ context, page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("index.html");
  const other = await context.newPage();
  await other.emulateMedia({ colorScheme: "light" });
  await other.goto("market.html");
  await other.click("#settingsBtn");
  await page.click("#settingsBtn");
  for (const [mode, shown] of [["dark", "dark"], ["light", "light"], ["dark", "dark"], ["system", "light"]]) {
    await page.getByLabel("Appearance").selectOption(mode);
    await expectTheme(other, shown, "the other tab");
    await expect(other.getByLabel("Appearance")).toHaveValue(mode);
  }
});

test("a language chosen in one tab reaches the other tabs", async ({ context, page }) => {
  await page.goto("index.html");
  const other = await context.newPage();
  await other.goto("market.html");
  const menu = () => other.locator("#settingsBtn").evaluate((b) => [document.documentElement.lang, b.getAttribute("aria-label") || b.textContent.trim()]);
  const english = await menu();
  await page.click("#settingsBtn");
  const language = page.locator("#settingsPanel select").first();
  for (const lang of ["uz", "ru"]) {
    await language.selectOption(lang);
    await expect.poll(async () => (await menu())[0]).toBe(lang);
    expect((await menu())[1]).not.toBe(english[1]);
  }
  await language.selectOption("en");
  await expect.poll(menu).toEqual(english);
});

test("the theme can still be chosen when storage is blocked", async ({ page }) => {
  await page.addInitScript(() => {
    for (const name of ["getItem", "setItem", "removeItem"]) Storage.prototype[name] = () => { throw new Error("blocked"); };
  });
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("index.html");
  await expectTheme(page, "light", "index.html");
  await page.click("#settingsBtn");
  await page.getByLabel("Appearance").selectOption("dark");
  await expectTheme(page, "dark", "index.html");
});

/* A misspelt or removed token fails silently in CSS, so look for it. A var() with a fallback
   still has a value, so only the ones without are checked. */
const unknownTokens = (page) => page.evaluate(() => {
  const used = new Set(), set = new Set();
  const walk = (rules) => [...rules].forEach((rule) => {
    if (rule.style) [...rule.style].filter((p) => p.startsWith("--")).forEach((p) => set.add(p));
    for (const [, name] of rule.cssText.matchAll(/var\((--[\w-]+)\s*\)/g)) used.add(name);
    if (rule.cssRules) walk(rule.cssRules);
  });
  /* Only the site's own sheets: a page is not allowed to read another site's rules. */
  [...document.styleSheets].filter((sheet) => !sheet.href || new URL(sheet.href).origin === location.origin)
    .forEach((sheet) => walk(sheet.cssRules));
  /* Values set on one element, such as a position on the home illustration. */
  document.querySelectorAll("[style]").forEach((el) => [...el.style].filter((p) => p.startsWith("--")).forEach((p) => set.add(p)));
  return [...used].filter((name) => !set.has(name));
});

test("no page uses a token that does not exist", async ({ page }) => {
  for (const path of ALL) {
    await page.goto(path);
    expect(await unknownTokens(page), path).toEqual([]);
  }
});

test.describe("signed in", () => {
  test.use({ role: "advertiser" });

  test("account views share the theme and use known tokens", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("ns-theme", "dark"));
    for (const path of VIEWS) {
      await page.goto(path);
      await expectTheme(page, "dark", path);
      expect(await unknownTokens(page), path).toEqual([]);
    }
  });
});
