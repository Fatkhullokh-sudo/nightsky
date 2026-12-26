const test = require("node:test");
const assert = require("node:assert");
const Ads = require("../js/ads.js");
const I = require("../js/insights.js");
const R = require("../js/reports.js");

test("practice results are labelled Simulated and filter by channel and date", () => {
  const rows = I.practiceRows(Ads.sample(), Ads.PLATFORMS, new Date("2026-12-26T00:00:00Z"));
  assert.ok(rows.length && rows.every((r) => r.data === "Simulated"));
  const one = I.filter(rows, { channel: "Meta Ads", from: "2026-12-26" });
  assert.equal(one.length, 1);
  assert.equal(I.kpis(rows).roas, null);
});

test("ROAS uses only rows that report revenue", () => {
  const k = I.kpis([{ spend: 10, revenue: 30 }, { spend: 90 }]);
  assert.equal(k.roas, 3);
  assert.equal(k.spend, 100);
});

test("revenue is read from a report when it has the column", () => {
  const { rows } = R.mapRows(R.parseCSV("Day,Cost,Conv. value\n2026-12-01,10,25"));
  assert.equal(rows[0].revenue, 25);
});

test("exported text cannot run as a spreadsheet formula", () => {
  assert.ok(I.toCSV([{ campaign: "=HYPERLINK(1)" }]).split("\n")[1].includes("'=HYPERLINK"));
});

test("several accounts per platform; no active account pauses its ads", () => {
  const s = Ads.sample();
  s.accounts.push({ id: "b", platform: "google", name: "Second", active: true });
  s.accounts[0].active = false;
  const n = Ads.normalize(s);
  assert.equal(n.campaigns[0].ads[0].account, "b");
  s.accounts[s.accounts.length - 1].active = false;
  const off = Ads.normalize(s);
  assert.equal(off.campaigns[0].ads[0].on, false);
  assert.ok(!off.connected.includes("google"));
});
