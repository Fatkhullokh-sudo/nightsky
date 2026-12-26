const test = require("node:test");
const assert = require("node:assert");
const I = require("../js/inventory.js");

test("30 sample placements with unique ids, 10 owners and real coordinates", () => {
  assert.equal(I.items.length, 30);
  assert.equal(new Set(I.items.map((p) => p.id)).size, 30);
  assert.equal(new Set(I.items.map((p) => p.owner)).size, 10);
  I.items.forEach((p) => assert.ok(p.lat > 37 && p.lat < 46 && p.lng > 56 && p.lng < 74 && p.price > 0 && p.example, p.id));
});

test("filters combine, and availability is repeatable", () => {
  const found = I.filter(I.items, { city: "Samarkand", channel: "Billboard", max: 30 });
  assert.deepEqual(found.map((p) => p.id), ["x16"]);
  assert.equal(I.booked("x1", 2026, 12, 5), I.booked("x1", 2026, 12, 5));
});
