// Analytics data accuracy: every row, campaigns per platform, and no invented currency.
const { test, expect } = require("./fixtures");
const AxeBuilder = require("@axe-core/playwright").default;

test.use({ role: "advertiser" });

const today = () => new Date().toISOString().slice(0, 10);
const stat = (source, campaign, spend, more) => ({ day: today(), source, campaign, spend, impressions: 10, clicks: 1, conversions: 1, ...more });
async function open(page, rows, lang) {
  await page.addInitScript(([r, l]) => { window.testStats = r; if (l) localStorage.setItem("ns-lang", l); }, [rows, lang]);
  await page.goto("live.html#statistics");
  await expect(page.locator("#bySource tr").nth(1)).toBeVisible();
}

test("reads more than 1,000 imported rows", async ({ page }) => {
  await open(page, Array.from({ length: 2500 }, (_, i) => stat("Google Ads", `c${i}`, 1)));
  await expect(page.locator("#bySource tr").filter({ hasText: "Google Ads" }).locator("td").nth(1)).toHaveText("25,000");
  await expect(page.locator("#byCampaignTitle")).toHaveText("Top 20 campaigns by clicks");
  await expect(page.locator("#campaignCount")).toHaveText("20 / 2500");
});

test("keeps same names apart and NightSky dollars apart from imported amounts", async ({ page }) => {
  /* the stand-in order is still in review, so this adds a NightSky order that was paid */
  await open(page, [stat("Google Ads", "Sale", 5000), stat("Meta Ads", "Sale", 7)]);
  await page.evaluate(() => Analytics.orders([{ status: "paid", cost: 120, views: 5, leads: 1, listings: { name: "Sale" }, order_events: [] }]));
  await expect(page.locator("#byCampaign tr")).toHaveCount(4);
  const costs = page.locator("#kpis .tile").filter({ has: page.locator("span", { hasText: /^Cost$/ }) });
  await expect(costs).toHaveText(["5,000CostGoogle AdsCurrency not recorded", "7CostMeta AdsCurrency not recorded", "$120CostNightSky"]);
  await expect(page.locator("#kpis")).not.toContainText("5,127");
  await expect(page.locator("#trend")).toHaveText("Choose one source to see costs.");

  await page.locator("#aSource").selectOption("NightSky");
  await expect(page.locator("#trendRange")).toContainText("max $120");
  await expect(page.locator("#trendCurrency")).toHaveText("");
  await page.locator("#aSource").selectOption("Meta Ads");
  await expect(page.locator("#trendCurrency")).toHaveText("Currency not recorded");
  await expect(page.locator("#kpis")).not.toContainText("$");
});

test("the date filter still applies", async ({ page }) => {
  await open(page, [stat("Google Ads", "new", 1), stat("Google Ads", "old", 2, { day: "2020-01-01" })]);
  await expect(page.locator("#campaignCount")).toHaveText("1 / 1");
  await page.locator("#aPeriod").selectOption("0");
  await expect(page.locator("#campaignCount")).toHaveText("2 / 2");
});

test("imports every row of a large file, in batches", async ({ page }) => {
  await open(page, [stat("Google Ads", "x", 1)]);
  const lines = Array.from({ length: 6200 }, (_, i) => `2026-12-01,c${i},1`).join("\n");
  await page.locator("#csvFile").setInputFiles({ name: "big.csv", mimeType: "text/csv", buffer: Buffer.from(`Date,Campaign,Clicks\n${lines}`) });
  await page.locator("#csvImport").click();
  await expect(page.locator("#csvMsg")).toHaveText("Imported 6200 rows.");
  expect(await page.evaluate(() => window.testUpserts.map((b) => b.length))).toEqual([1000, 1000, 1000, 1000, 1000, 1000, 200]);
});

for (const [lang, words] of [["uz", "Valyuta qayd etilmagan"], ["ru", "Валюта не указана"]]) {
  for (const scheme of ["light", "dark"]) {
    test(`new labels are translated and pass axe: ${lang} ${scheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await open(page, [stat("Google Ads", "Sale", 5)], lang);
      await expect(page.locator("#bySource small")).toHaveText([words, words]);
      await expect(page.locator("#byReport")).toBeVisible();
      const found = await new AxeBuilder({ page }).include("#analyticsBox").analyze();
      expect(found.violations.map((v) => v.id)).toEqual([]);
    });
  }
}

const csv = (name, body) => ({ name, mimeType: "text/csv", buffer: Buffer.from(`Date,Campaign,Impressions,Clicks,Cost\n${body}`) });
async function importFile(page, file) {
  await page.locator("#csvMsg").evaluate((e) => { e.textContent = ""; });
  await page.locator("#csvFile").setInputFiles(file);
  await page.locator("#csvImport").click();
  await expect(page.locator("#csvMsg")).toContainText("Imported");
}

test("amounts from two files are listed per file and not added", async ({ page }) => {
  const day = today();
  await open(page, [stat("Google Ads", "a", 5000), stat("Google Ads", "b", 7)]);
  const tileFor = (label) => page.locator("#kpis .tile").filter({ has: page.locator("span", { hasText: new RegExp(`^${label}$`) }) });
  await expect(tileFor("Cost").locator("b")).toHaveText("-");
  await expect(page.locator("#reportsHint")).toBeVisible();

  await importFile(page, csv("uzs.csv", `${day},a,10,1,5000`));
  await importFile(page, csv("usd.csv", `${day},b,10,1,7`));
  await expect(page.locator("#byReport tr")).toHaveCount(3);
  await expect(page.locator("#byReport")).toContainText("uzs.csv");
  await expect(page.locator("#byReport")).toContainText("5,000Currency not recorded");
  await expect(tileFor("Cost").locator("b")).toHaveText("-");
  await expect(page.locator("#analyticsBox")).not.toContainText("5,007");

  /* one file holding both rows can be totalled */
  await importFile(page, csv("one.csv", `${day},a,10,1,5000\n${day},b,10,1,7`));
  await expect(tileFor("Cost").locator("b")).toHaveText("5,007");
  await expect(page.locator("#reportsHint")).toBeHidden();
});

test("CTR ignores NightSky views and says when it is not available", async ({ page }) => {
  await open(page, [stat("Google Ads", "Sale", 5)]);
  await page.evaluate(() => Analytics.orders([{ status: "paid", cost: 120, views: 990, leads: 1, listings: { name: "Screen" }, order_events: [] }]));
  const ctr = page.locator("#kpis .tile").filter({ has: page.locator("span", { hasText: /^CTR$/ }) });
  await expect(ctr).toHaveText("10%CTRExcludes sources without click tracking.");
  await page.locator("#aSource").selectOption("NightSky");
  await expect(ctr.locator("b")).toHaveText("Not available");
  await expect(page.locator("#bySource tr").nth(1).locator("td").nth(3)).toHaveText("Not available");
});
