const test = require("node:test");
const assert = require("node:assert");
const Ads = require("../js/ads.js");

test("the daily budget is split in whole dollars", () => {
  const c = Ads.create(1, "Test", 10, ["google", "meta", "telegram"]);
  assert.equal(c.ads.reduce((s, a) => s + a.budget, 0), 10);
});

test("bad input makes no campaign", () => {
  assert.equal(Ads.create(1, " ", 10, ["google"]), null);
  assert.equal(Ads.create(1, "x", 1, ["google", "meta"]), null);
  assert.equal(Ads.create(1, "x", 10, ["toString"]), null);
  assert.equal(Ads.create(1, "x", NaN, ["google"]), null);
});

test("paused ads get no results and spend stays within budget", () => {
  const c = Ads.create(1, "Test", 40, ["google", "meta"]);
  c.ads[1].on = false;
  const [after] = Ads.runDay([c], 1);
  assert.equal(after.ads[1].days.length, 0);
  assert.ok(after.ads[0].days[0].spend <= after.ads[0].budget);
  assert.equal(c.ads[0].days.length, 0);
});

test("rates with nothing to divide by are empty", () => {
  const t = Ads.totals([]);
  assert.deepEqual([t.ctr, t.cpc, t.cpa], [null, null, null]);
});

test("a suggestion moves money without changing the total", () => {
  let list = [Ads.create(1, "Test", 100, ["google", "nightsky"])];
  for (let d = 1; d <= 14; d++) list = Ads.runDay(list, d);
  const s = Ads.suggest(list);
  assert.equal(s.to, "google");
  const next = Ads.apply(list, s);
  assert.equal(next[0].ads.reduce((n, a) => n + a.budget, 0), 100);
});
