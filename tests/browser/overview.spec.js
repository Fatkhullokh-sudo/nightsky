/* The Overview: real records only, honest gaps, three languages, no jumping. */
"use strict";
const { test, expect, standIn } = require("./fixtures.js");

test.use({ role: "advertiser" });
const kpi = (page, id) => page.locator(`[data-kpi="${id}"] b`);
const records = (page, tables) => page.route("**/js/vendor/supabase.js*", (route) =>
  route.fulfill({ contentType: "text/javascript", body: `(${standIn})("advertiser", ${JSON.stringify(tables)})` }));

test("shows the figures from imported files and says what is missing", async ({ page }) => {
  await page.goto("live.html#home");
  await expect(kpi(page, "spend")).toHaveText("$2");
  await expect(kpi(page, "impressions")).toHaveText("100");
  await expect(kpi(page, "clicks")).toHaveText("5");
  await expect(kpi(page, "ctr")).toHaveText("5%");
  await expect(kpi(page, "roas")).toHaveText("Not available");
  await expect(page.locator("#ovSources li")).toContainText("Google Ads");
  await expect(page.locator("#ovPending")).toContainText("Nothing is waiting for you.");
});

test("with no records nothing is made up", async ({ page }) => {
  await records(page, { orders: [], ad_stats: [] });
  await page.goto("live.html#home");
  for (const id of ["spend", "impressions", "clicks", "ctr", "conversions", "roas"]) await expect(kpi(page, id)).toHaveText("Not available");
  await expect(page.locator("#ovActivity")).toContainText("No order activity yet.");
  await expect(page.locator("#ovTrend i")).toHaveCount(0);
});

test("lists what waits for you and what happened", async ({ page }) => {
  const listings = { name: "Test screen", channel: "Billboard", unit: "week" };
  await records(page, { orders: [{ id: 7, status: "approved", qty: 1, cost: 120, text_uz: "Salom", text_ru: "", link: "", views: 0, leads: 0, listings,
    order_events: [{ id: 1, status: "approved", actor: "someone", at: "2026-12-20T10:00:00Z" }] }] });
  await page.goto("live.html#home");
  await expect(page.locator("#ovPending li")).toContainText("Order #7");
  await expect(page.locator("#ovActivity li")).toContainText("By the other side");
  await page.locator("#overview [data-tab=orders]").click();
  await expect(page.locator("#list")).toBeVisible();
  await expect(page.locator("#overview")).toBeHidden();
});

for (const [lang, title, missing] of [["uz", "Kunlik xarajat", "Mavjud emas"], ["ru", "Расходы по дням", "Недоступно"]]) {
  test(`is translated: ${lang}`, async ({ page }) => {
    await page.addInitScript((l) => localStorage.setItem("ns-lang", l), lang);
    await page.goto("live.html#home");
    await expect(page.locator("#ovTrendTitle")).toHaveText(title);
    await expect(kpi(page, "roas")).toHaveText(missing);
    const english = await page.locator("#overview").evaluate((n) => (n.innerText.match(/\b(Waiting|Recent|Open|Imported|Paid|Order|No|Cost|Views|Leads)\b/g) || []));
    expect(english).toEqual([]);
  });
}

for (const lang of ["en", "uz", "ru"]) {
  test(`fits and stays still while loading: ${lang}`, async ({ context, page }) => {
    await page.addInitScript((l) => {
      localStorage.setItem("ns-lang", l);
      window.shift = 0;
      new PerformanceObserver((list) => list.getEntries().forEach((e) => { if (!e.hadRecentInput) window.shift += e.value; }))
        .observe({ type: "layout-shift", buffered: true });
    }, lang);
    await context.route("**/js/**", async (route) => { await new Promise((r) => setTimeout(r, 60)); await route.fallback(); });
    for (const width of [320, 390, 768, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("live.html#home");
      await page.reload();
      await expect(kpi(page, "roas")).toBeVisible();
      await page.waitForLoadState("networkidle");
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `too wide at ${width}px`).toBeLessThanOrEqual(1);
      expect(await page.evaluate(() => window.shift), `layout shift at ${width}px`).toBeLessThanOrEqual(0.1);
    }
  });
}
