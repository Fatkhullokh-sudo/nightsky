const test = require("node:test");
const assert = require("node:assert");
const n = require("../js/core.js");

test("allocation adds up to the budget", () => {
  const r = n.allocate(100, { a: 1, b: 1, c: 1 });
  assert.strictEqual(r.a + r.b + r.c, 100);
});
test("zero budget gives an empty plan", () => assert.deepStrictEqual(n.allocate(0, { a: 1 }), {}));
test("fees are 5% + 5%", () => {
  assert.deepStrictEqual(n.fees(1000), { customerPays: 1050, ownerReceives: 950, nightskyRevenue: 100 });
});
test("good creative scores 100", () => {
  const r = n.starScore({ headline: "Fresh coffee nearby", cta: "Order now", textColor: "#ffffff", bgColor: "#000000", channel: "dooh" });
  assert.strictEqual(r.score, 100);
});
test("poor creative gets three tips", () => {
  const r = n.starScore({ headline: "", cta: "", textColor: "#777777", bgColor: "#888888", channel: "dooh" });
  assert.strictEqual(r.score, 0);
  assert.strictEqual(r.tips.length, 3);
});
test("lift is measured against control", () => {
  const r = n.lift(4000, 180, 4000, 120);
  assert.strictEqual(Math.round(r.liftPct), 50);
  assert.ok(r.significant);
});
test("quote respects availability", () => {
  const s = { pricePerDay: 100, daysAvailable: 10 };
  assert.strictEqual(n.quote(s, 5).customerPays, 525);
  assert.strictEqual(n.quote(s, 11), null);
  assert.strictEqual(n.quote(s, 1.5), null);
});
test("orders cannot skip steps", () => {
  const o = { status: "requested" };
  assert.strictEqual(n.advance(o, "live").status, "requested");
  assert.strictEqual(n.advance(o, "accepted").status, "accepted");
  assert.deepStrictEqual(n.nextStatuses("completed"), []);
});
