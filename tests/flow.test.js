const test = require("node:test");
const assert = require("node:assert");
const F = require("../js/flow.js");
const order = { status: "draft", textUz: "Yangi qahva", textRu: "", channel: "Billboard", cost: 100 };

test("each side can only do its own steps", () => {
  const sent = F.move(order, "advertiser", "in_review");
  assert.strictEqual(sent.status, "in_review");
  assert.strictEqual(F.move(sent, "advertiser", "approved"), sent);
  assert.strictEqual(F.move(sent, "partner", "changes_requested", ""), sent);
  assert.strictEqual(F.move(sent, "partner", "approved").status, "approved");
});
test("blocked ads cannot be sent", () => {
  const bad = Object.assign({}, order, { textUz: "" });
  assert.strictEqual(F.move(bad, "advertiser", "in_review"), bad);
});
test("checker flags risky words but not words that only look similar", () => {
  const arts = (textUz, channel = "Billboard") => F.checkAd({ textUz, channel }).map((i) => i.article);
  assert.deepStrictEqual(arts("Eng yaxshi qahva"), [5]);
  assert.deepStrictEqual(arts("№ 1 qahva"), [5]);
  assert.deepStrictEqual(arts("Engil nonushta"), []);
  assert.deepStrictEqual(arts("Kazino"), [46]);
  assert.deepStrictEqual(arts("Yangi qahva", "Telegram"), [18]);
  assert.deepStrictEqual(arts("Reklama: yangi qahva", "Telegram"), []);
});
test("report counts only paid orders", () => {
  const t = F.totals([order, Object.assign({}, order, { status: "paid", leads: 4 })]);
  assert.deepStrictEqual(t.Billboard, { spend: 100, views: 0, leads: 4 });
});
