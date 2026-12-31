const test = require("node:test");
const assert = require("node:assert");
const O = require("../js/overview.js");
const Flow = require("../js/flow.js");

const now = Date.parse("2026-12-30T12:00:00Z");
const order = { day: "2026-12-29", source: "NightSky", spend: 100, impressions: 1000, clicks: 0, conversions: 4 };
const file = { day: "2026-12-28", source: "Google Ads", spend: 50, impressions: 500, clicks: 25, conversions: 1 };

test("figures add orders and files, and CTR uses files only", () => {
  const f = O.figures([order], [file], 30, now);
  assert.deepEqual([f.spend, f.impressions, f.clicks, f.conversions, f.ctr], [150, 1500, 25, 5, 5]);
});

test("what cannot be worked out is not shown as zero", () => {
  const none = O.figures([], [], 30, now);
  assert.deepEqual([none.spend, none.impressions, none.clicks, none.ctr, none.conversions, none.roas], [null, null, null, null, null, null]);
  const onlyOrders = O.figures([order], [], 30, now);
  assert.equal(onlyOrders.clicks, null);
  assert.equal(onlyOrders.ctr, null);
  assert.equal(O.figures([order], [file], 30, now).roas, null);
});

test("files that could not be read leave no partial totals", () => {
  const f = O.figures([order], null, 30, now);
  assert.deepEqual([f.spend, f.impressions, f.conversions], [null, null, null]);
});

test("the period leaves older days out", () => {
  const old = Object.assign({}, file, { day: "2026-10-01" });
  assert.equal(O.figures([], [old, file], 7, now).spend, 50);
  assert.equal(O.figures([], [old, file], 0, now).spend, 100);
});

test("days and sources are grouped and ordered", () => {
  assert.deepEqual(O.daily([order, file, file]), [["2026-12-28", 100], ["2026-12-29", 100]]);
  assert.deepEqual(O.sources([file, order]).map((s) => [s.name, s.spend, s.last]), [["NightSky", 100, "2026-12-29"], ["Google Ads", 50, "2026-12-28"]]);
});

test("waiting orders depend on the role, and activity is newest first", () => {
  const orders = [{ id: 1, status: "in_review", order_events: [{ status: "in_review", at: "2026-12-01", actor: "a" }] },
    { id: 2, status: "approved", order_events: [{ status: "approved", at: "2026-12-05", actor: "p" }] }];
  assert.deepEqual(O.pending(orders, "partner", Flow.actions).map((o) => o.id), [1]);
  assert.deepEqual(O.pending(orders, "advertiser", Flow.actions).map((o) => o.id), [2]);
  assert.deepEqual(O.activity(orders, "a").map((e) => [e.order, e.mine]), [[2, false], [1, true]]);
});
