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

test("campaign rows are filtered together and sorted with empty values last", () => {
  const r = (name, platforms, status, budget, spend) => ({ name, platforms, status, budget, t: { spend } });
  const rows = [r("Coffee", ["Google Ads", "Meta Ads"], "Active", 60, 5), r("Tea shop", ["Meta Ads"], "Paused", null, 9), r("Cofe 2", ["Google Ads"], "Active", 10, 1)];
  const names = (o) => D.arrange(rows, o).map((x) => x.name);
  assert.deepEqual(names(), ["Tea shop", "Coffee", "Cofe 2"]);
  assert.deepEqual(names({ q: " COF ", platform: "Meta Ads", status: "Active" }), ["Coffee"]);
  assert.deepEqual(names({ sort: "budget", down: false }), ["Cofe 2", "Coffee", "Tea shop"]);
  assert.deepEqual(names({ sort: "budget", down: true }), ["Coffee", "Cofe 2", "Tea shop"]);
  assert.deepEqual(names({ sort: "name", down: false }), ["Cofe 2", "Coffee", "Tea shop"]);
  assert.equal(rows[0].name, "Coffee");
});

test("campaign status always agrees with its platform statuses", () => {
  const campaign = { ads: [{ platform: "google", on: true }, { platform: "meta", on: false }] };
  assert.deepEqual(D.campaignState(campaign, ["google", "meta"]), { status: "Active", running: 1, total: 2 });
  assert.deepEqual(D.campaignState(campaign, ["meta"]), { status: "Paused", running: 0, total: 2 });
  assert.equal(D.adState(campaign.ads[0], []), "Disconnected");
  assert.equal(D.adState(campaign.ads[1], ["meta"]), "Paused");
});

test("cost per conversion is empty without conversions", () => {
  assert.equal(D.totals([row(1, 10)]).cpa, null);
  assert.equal(D.totals([{ ...row(1, 10), conversions: 4 }]).cpa, 2.5);
});
