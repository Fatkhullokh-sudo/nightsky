const test = require("node:test");
const assert = require("node:assert/strict");
const Telegram = require("../js/telegram.js");

test("normalizes the Telegram account without inventing missing balances", () => {
  const account = Telegram.normalizeAccount({ account_id: "a-1", title: "Main", currency: "TON", remaining_budget: 10, spent_budget: null });
  assert.equal(account.account_id, "a-1");
  assert.equal(account.title, "Main");
  assert.equal(account.remaining_budget, 10);
  assert.equal(account.spent_budget, null);
  assert.equal(account.ads_budget, null);
});

test("normalizes ad rows and limits output to 50 records", () => {
  const rows = Telegram.normalizeAds(Array.from({ length: 60 }, (_, i) => ({
    ad_id: i, title: "Ad " + i, status: "active", views: 100, clicks: 4, spent_budget: 1.25, currency: "TON",
  })));
  assert.equal(rows.length, 50);
  assert.equal(rows[0].ad_id, "0");
  assert.equal(rows[0].views, 100);
  assert.equal(rows[0].actions, null);
});

test("missing and malformed ad collections are safe", () => {
  assert.deepEqual(Telegram.normalizeAds(null), []);
  assert.deepEqual(Telegram.normalizeAds({ ads: [] }), []);
});

test("money formatting preserves the account currency label", () => {
  assert.equal(Telegram.formatMoney(12.5, "TON"), "12.5 TON");
  assert.equal(Telegram.formatMoney(null, "EUR"), "—");
});

test("browser code does not persist Telegram tokens", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const source = fs.readFileSync(path.join(__dirname, "../js/telegram.js"), "utf8");
  assert.doesNotMatch(source, /localStorage|sessionStorage/);
});

test("Edge Function exposes only the two Telegram read methods", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const source = fs.readFileSync(path.join(__dirname, "../supabase/functions/telegram-ads/index.ts"), "utf8");
  assert.match(source, /"getCurrentAccount" \| "getAdsList"/);
  assert.doesNotMatch(source, /\b(createAd|editAd|deleteAd|pauseAd|resumeAd|increaseAdBudget|decreaseAdBudget)\b/);
});

test("failed calls map to a message, including expired sessions and a missing function", () => {
  assert.equal(Telegram.errorCode(401, { message: "Invalid JWT" }), "signin_required");
  assert.equal(Telegram.errorCode(422, { error: "telegram_invalid_token" }), "telegram_invalid_token");
  assert.equal(Telegram.errorCode(404, { error: "not_connected" }), "not_connected");
  assert.equal(Telegram.errorCode(404, { code: "NOT_FOUND" }), "not_deployed");
  assert.equal(Telegram.errorCode(undefined, null), "not_deployed");
  assert.equal(Telegram.errorCode(500, null), "");
});

test("ad statuses are readable and unknown ones are shown as sent", () => {
  assert.equal(Telegram.statusLabel("ready_for_review"), "Not submitted");
  assert.equal(Telegram.statusLabel("constructor"), "constructor");
});
