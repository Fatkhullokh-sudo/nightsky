const test = require("node:test");
const assert = require("node:assert");
const { parseCSV, mapRows } = require("../js/reports.js");
const I = require("../js/services/import-save.js");

const rows = (csv) => mapRows(parseCSV(csv)).rows;

test("campaign IDs keep same-named campaigns apart in a file", () => {
  const out = rows("Day,Campaign,Campaign ID,Currency code,Cost\n2026-12-01,Sale,11,USD,5\n2026-12-01,Sale,22,USD,7\n");
  assert.deepEqual(out.map((r) => [r.campaign_id, r.spend, r.currency]), [["11", 5, "USD"], ["22", 7, "USD"]]);
});

test("currency comes from a column or the money heading, and is never guessed", () => {
  assert.equal(rows("Reporting starts,Campaign name,Amount spent (UZS)\n2026-12-01,A,5\n")[0].currency, "UZS");
  assert.equal(rows("Day,Campaign,Cost (EUR)\n2026-12-01,A,5\n")[0].currency, "EUR");
  assert.equal("currency" in rows("Day,Campaign,Cost\n2026-12-01,A,$5\n")[0], false);
  assert.equal("currency" in rows("Day,Campaign,Currency,Cost\n2026-12-01,A,dollars,5\n")[0], false);
});

test("two currencies for one campaign on one day are refused", () => {
  assert.match(mapRows(parseCSV("Day,Campaign,Currency,Cost\n2026-12-01,A,USD,5\n2026-12-01,A,UZS,7\n")).error, /two currencies/);
});

/* SIMULATED from here on: a stand-in object, not a database. Real database tests: supabase/tests/import_db.js
   A stand-in for the database, before (old = true) or after update 009. */
function fake(old, stored = []) {
  const calls = [];
  const query = { eq: () => query, gte: () => query, lte: () => query, order: () => query,
    range: async (from, to) => (old ? { error: { code: "42703" } } : { data: stored.slice(from, Math.min(to + 1, from + 1000)) }) };
  return { calls, from: () => ({ select: () => query, upsert: async (list, options) => (calls.push({ list, options }), {}) }) };
}
const row = (extra) => ({ day: "2026-12-01", campaign: "Sale", impressions: 0, clicks: 0, spend: 1, conversions: 0, ...extra });

test("before the database update, IDs and other currencies are refused", async () => {
  for (const list of [[row({ campaign_id: "1" })], [row({ currency: "UZS" })], [row({ campaign_id: "1" }), row({ campaign_id: "2" })]]) {
    const db = fake(true);
    assert.equal((await I.save(db, "Meta Ads", list)).saved, false);
    assert.equal(db.calls.length, 0);
  }
  const db = fake(true);
  assert.match((await I.save(db, "Meta Ads", [row({ currency: "USD" })])).message, /not stored/);
  assert.equal("currency" in db.calls[0].list[0], false);
});

test("same name, different IDs is allowed; ID mixed with name only is not", () => {
  assert.equal(I.mixedIdentity([], [row({ campaign_id: "1" }), row({ campaign_id: "2", day: "2026-12-02" })]), null);
  assert.equal(I.mixedIdentity([], [row({ campaign_id: "1" }), row({ day: "2026-12-02" })]), "Sale");
  assert.equal(I.mixedIdentity([row({ day: "2026-01-01", campaign_id: "1" })], [row()]), "Sale");
});

test("IDs rounded by a spreadsheet are refused", () => {
  assert.match(mapRows(parseCSV("Day,Campaign,Campaign ID,Cost\n2026-12-01,A,1.2E+11,5\n")).error, /rounded/);
});

test("an ID and a campaign name that look alike are not merged", () => {
  assert.equal(rows("Day,Campaign,Campaign ID,Cost\n2026-12-01,X,77,5\n2026-12-01,77,,7\n").length, 2);
});

test("after the update the identity and currency are saved", async () => {
  const db = fake(false);
  await I.save(db, "Meta Ads", [row({ campaign_id: "1", currency: "USD" }), row({ day: "2026-12-02", campaign: "Other" })]);
  assert.equal(db.calls[0].options.onConflict, "user_id,source,day,campaign_key");
  assert.deepEqual(db.calls[0].list.map((r) => [r.campaign_id, r.currency]), [["1", "USD"], ["", ""]]);
});

test("a day already stored without an ID is not counted a second time", async () => {
  const db = fake(false, [{ day: "2026-12-01", campaign: "Sale", campaign_id: "" }]);
  assert.equal((await I.save(db, "Meta Ads", [row({ campaign_id: "1" })])).saved, false);
  assert.equal(db.calls.length, 0);
});

test("common currency column headings are all read", () => {
  for (const heading of ["Currency", "Currency code", "Currency (code)", "Валюта"]) {
    assert.equal(rows(`Day,Campaign,${heading},Cost\n2026-12-01,A,uzs,5\n`)[0].currency, "UZS", heading);
  }
});

test("a stored currency is never replaced by another one or by unknown", async () => {
  const stored = [{ day: "2026-12-01", campaign: "Sale", campaign_id: "", currency: "USD" }];
  for (const currency of ["UZS", undefined]) {
    const db = fake(false, stored);
    const done = await I.save(db, "Meta Ads", [row(currency ? { currency } : {})]);
    assert.deepEqual([done.saved, db.calls.length], [false, 0]);
    assert.match(done.message, /stored in USD/);
  }
  assert.equal((await I.save(fake(false, stored), "Meta Ads", [row({ currency: "USD" })])).saved, true);
  assert.equal((await I.save(fake(false, stored), "Meta Ads", [row({ day: "2026-12-02", currency: "UZS" })])).saved, true);
  assert.equal((await I.save(fake(false, [{ ...stored[0], currency: "" }]), "Meta Ads", [row({ currency: "UZS" })])).saved, true);
});

test("stored rows past the first page are checked too", async () => {
  const many = Array.from({ length: 1500 }, (_, i) => ({ day: "2026-12-01", campaign: `C${i}`, campaign_id: "", currency: "USD" }));
  const done = await I.save(fake(false, many), "Meta Ads", [row({ campaign: "C1400", currency: "UZS" })]);
  assert.equal(done.saved, false);
});
