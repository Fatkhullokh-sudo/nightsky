const test = require("node:test");
const assert = require("node:assert");
const { parseCSV, mapRows, summarize, byCampaign, currencyOf, withReports, utmLink } = require("../js/reports.js");
const { suggest } = require("../js/advisor.js");
const { translate } = require("../js/settings.js");
const { words } = require("../js/i18n.js");

test("reads a Google Ads export with a title line and a total", () => {
  const csv = 'Campaign report\nDay,Campaign,Impr.,Clicks,Cost,Conversions\n2026-12-01,"Sale, winter","1,200",30,"1,050.50",2\nTotal,,1200,30,1050.50,2\n';
  assert.deepStrictEqual(mapRows(parseCSV(csv)).rows,
    [{ day: "2026-12-01", campaign: "Sale, winter", impressions: 1200, clicks: 30, spend: 1050.5, conversions: 2 }]);
});

test("reads a Russian export and adds up rows of one day", () => {
  const csv = "Дата;Кампания;Показы;Клики;Расход\n01.12.2026;A;100;5;1,5\n01.12.2026;A;100;5;1,5\n";
  assert.deepStrictEqual(mapRows(parseCSV(csv)).rows,
    [{ day: "2026-12-01", campaign: "A", impressions: 200, clicks: 10, spend: 3, conversions: 0 }]);
});

test("refuses files without the needed columns and impossible dates", () => {
  assert.ok(mapRows(parseCSV("Name,Total\na,1")).error);
  assert.ok(mapRows(parseCSV("Date,Clicks\n2026-13-45,1")).error);
});

test("ratios are null instead of dividing by zero", () => {
  assert.strictEqual(summarize([]).ctr, null);
  assert.strictEqual(summarize([{ impressions: 1000, clicks: 10, spend: 5, conversions: 0 }]).cpm, 5);
});

const stat = (source, campaign, spend, report = "f1") => ({ source, campaign, spend, report, impressions: 100, clicks: 10, conversions: 2 });

test("the same campaign name on two platforms stays two campaigns", () => {
  const groups = byCampaign([stat("Google Ads", "Sale", 1), stat("Meta Ads", "Sale", 2), stat("Google Ads", "Sale", 3)]);
  assert.deepStrictEqual(groups.map((g) => [g.source, summarize(g.rows).spend]), [["Google Ads", 4], ["Meta Ads", 2]]);
});

test("only NightSky amounts have a known currency", () => {
  assert.strictEqual(currencyOf("NightSky"), "USD");
  ["Google Ads", "Meta Ads", "Yandex Direct", "Other"].forEach((s) => assert.strictEqual(currencyOf(s), null));
});

test("money from different sources is never added together", () => {
  for (const other of ["NightSky", "Meta Ads"]) {
    const t = summarize([stat("Google Ads", "a", 5000), stat(other, "b", 120)]);
    assert.deepStrictEqual([t.spend, t.cpc, t.cpm, t.cpa], [null, null, null, null]);
    assert.strictEqual(t.clicks, other === "NightSky" ? 10 : 20);
  }
});

test("CTR leaves out sources without click tracking, and is not 0% when unknown", () => {
  const order = { source: "NightSky", impressions: 900, clicks: 0, spend: 1, conversions: 0 };
  assert.strictEqual(summarize([stat("Google Ads", "a", 1), order]).ctr, 10);
  assert.strictEqual(summarize([order]).ctr, null);
  assert.strictEqual(summarize([order]).clicks, null);
  assert.strictEqual(summarize([stat("Google Analytics", "a", 0)]).ctr, null);
  assert.strictEqual(summarize([{ ...stat("Meta Ads", "a", 1), clicks: 0 }]).ctr, 0);
});

test("amounts of different or unknown files are not added", () => {
  assert.strictEqual(summarize([stat("Google Ads", "a", 5, "f1"), stat("Google Ads", "b", 7, "f2")]).spend, null);
  assert.strictEqual(summarize([stat("Google Ads", "a", 5, null), stat("Google Ads", "b", 7, null)]).spend, null);
  assert.strictEqual(summarize([stat("Google Ads", "a", 5), stat("Google Ads", "b", 7)]).spend, 12);
  const memory = { files: {}, rows: { [JSON.stringify(["Google Ads", "d", "c"])]: ["f1", 5] } };
  const row = { source: "Google Ads", day: "d", campaign: "c", spend: 5 };
  assert.strictEqual(withReports([row], memory)[0].report, "f1");
  assert.strictEqual(withReports([{ ...row, spend: 6 }], memory)[0].report, undefined);
});

test("campaign IDs keep same-named campaigns apart, and none are made up", () => {
  const names = (csv) => mapRows(parseCSV(csv)).rows.map((r) => r.campaign);
  assert.deepStrictEqual(names("Date,Campaign ID,Campaign,Clicks\n2026-12-01,11,Sale,1\n2026-12-01,22,Sale,2\n2026-12-01,33,Other,1"),
    ["Sale (ID 11)", "Sale (ID 22)", "Other"]);
  assert.deepStrictEqual(names("Date,Campaign,Clicks\n2026-12-01,Sale,1\n2026-12-01,Sale,2"), ["Sale"]);
});

test("tracking links", () => {
  assert.strictEqual(utmLink("https://a.uz/p?x=1", "telegram", "", "sale"), "https://a.uz/p?x=1&utm_source=telegram&utm_campaign=sale");
  assert.strictEqual(utmLink("javascript:alert(1)", "a", "b", "c"), "");
});

test("suggests only what the budget can buy", () => {
  const found = suggest([{ name: "a", price: 100, audience: 10 }, { name: "b", price: 10, audience: 500 }], 50);
  assert.deepStrictEqual(found.map((f) => [f.l.name, f.units]), [["b", 4]]);
});

test("translation", () => {
  assert.deepStrictEqual(Object.keys(words.uz), Object.keys(words.ru));
  assert.strictEqual(translate("Orders", "ru"), "Заказы");
  assert.strictEqual(translate("Total: $21 including the 5% fee", "uz"), "Jami: $21, 5% komissiya bilan");
  assert.strictEqual(translate("Order 3: in review", "ru"), "Заказ 3: на проверке");
  assert.strictEqual(translate("Something typed", "ru"), "Something typed");
  assert.strictEqual(translate("Orders", "en"), "Orders");
});
