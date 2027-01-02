// The shared money, metric and date rules.
const test = require("node:test");
const assert = require("node:assert");
const M = require("../js/metrics.js");
const { mapRows, parseCSV } = require("../js/reports.js");

const row = (source, more) => ({ source, day: "2026-12-01", campaign: "c", impressions: 100, clicks: 10, spend: 5, conversions: 2, report: "f", ...more });
const order = { status: "paid", cost: 120, views: 50, leads: 3, listings: { name: "Screen" }, order_events: [{ status: "paid", at: "2026-12-31T20:30:00Z" }] };

test("each kind of source keeps its own numbers", () => {
  const s = M.summarize([row("Google Ads"), row("Google Analytics"), ...M.orderRows([order], "advertiser")]);
  assert.deepStrictEqual([s.impressions, s.clicks, s.conversions], [100, 10, 2]);
  assert.deepStrictEqual([s.pageViews, s.visits, s.events], [100, 10, 2]);
  assert.deepStrictEqual([s.listingViews, s.leads], [50, 3]);
  assert.strictEqual(s.spend, null);
  assert.strictEqual(s.ctr, 10);
});

test("Yandex Direct is advertising, Yandex Metrica is not", () => {
  assert.strictEqual(M.summarize([row("Yandex Direct")]).ctr, 10);
  assert.strictEqual(M.summarize([row("Yandex Metrica")]).ctr, null);
});

test("no data is null and a real zero is 0", () => {
  const none = M.summarize([]);
  assert.deepStrictEqual([none.spend, none.impressions, none.clicks, none.conversions], [null, null, null, null]);
  const zero = M.summarize([row("Google Ads", { clicks: 0, spend: 0 })]);
  assert.deepStrictEqual([zero.clicks, zero.spend, zero.ctr], [0, 0, 0]);
  const lacking = M.summarize([row("Google Ads", { clicks: 0, missing: ["clicks"] })]);
  assert.deepStrictEqual([lacking.clicks, lacking.ctr, lacking.cpc], [null, null, null]);
  assert.strictEqual(M.summarize([row("Google Ads"), row("Google Ads", { spend: 0, missing: ["spend"] })]).spend, null);
  assert.deepStrictEqual(mapRows(parseCSV("Date,Impressions\n2026-12-01,5")).missing, ["clicks", "spend", "conversions"]);
});

test("a media owner's orders are income, not spend", () => {
  const s = M.summarize(M.orderRows([order], "partner"));
  assert.deepStrictEqual([s.spend, s.income, s.cpl], [null, 120, null]);
  const mine = M.summarize(M.orderRows([order], "advertiser"));
  assert.deepStrictEqual([mine.spend, mine.income, mine.cpl], [120, null, 40]);
});

test("days are Tashkent days, and an unmarked order has none", () => {
  assert.strictEqual(M.dayOf("2026-12-31T20:30:00Z"), "2027-01-01");
  assert.strictEqual(M.dayOf("2026-12-31T18:59:00Z"), "2026-12-31");
  assert.strictEqual(M.dayOf(null), null);
  assert.strictEqual(M.orderRows([order], "advertiser")[0].day, "2027-01-01");
  const [undated] = M.orderRows([{ ...order, order_events: [] }], "advertiser");
  assert.strictEqual(undated.day, null);
  assert.strictEqual(M.inPeriod(undated, M.since(30)), false);
  assert.strictEqual(M.inPeriod(undated, M.since(0)), true);
});

test("loads every page and drops repeats", async () => {
  const table = Array.from({ length: 2300 }, (_, id) => ({ id }));
  const { data } = await M.loadAll(() => ({ range: async (a, b) => ({ data: table.slice(a, b + 1) }) }));
  assert.strictEqual(data.length, 2300);
  const failed = await M.loadAll(() => ({ range: async () => ({ data: null, error: new Error("no") }) }));
  assert.strictEqual(failed.data, null);
});
