const test = require("node:test");
const assert = require("node:assert");
const D = require("../js/services/overview-data.js");
const Ads = require("../js/ads.js");

const row = (day, spend, clicks = 0, impressions = 0) => ({ day, spend, clicks, impressions, conversions: 0 });

test("practice rows carry every simulated result once", () => {
  const state = Ads.sample();
  const rows = D.practiceRows(state, Ads.PLATFORMS);
  assert.equal(rows.length, 7 * 4);
  assert.equal(D.totals(rows).spend, Ads.totals(state.campaigns[0].ads.flatMap((a) => a.days)).spend);
});

test("rates are empty, not zero, when nothing can be divided", () => {
  const t = D.totals([]);
  assert.deepEqual([t.ctr, t.cpc], [null, null]);
});

test("a period covers whole days, including days with no rows", () => {
  assert.deepEqual(D.period([], 9, 7), [3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual(D.period([], 3, 7), [1, 2, 3]);
  assert.deepEqual(D.period([row("2026-12-01", 1)], "2026-12-03", 0), ["2026-12-01", "2026-12-02", "2026-12-03"]);
  assert.equal(D.period([], "2026-12-03", 7).length, 7);
});

test("change is shown only against a complete earlier period", () => {
  const rows = [row(1, 10), row(2, 10), row(3, 15), row(4, 15)];
  assert.equal(D.change(rows, [3, 4], "spend"), 50);
  assert.equal(D.change(rows, [2, 3, 4], "spend"), null);
  assert.equal(D.change([row(1, 0), row(2, 5)], [2], "spend"), null);
});
