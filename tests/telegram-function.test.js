/* Runs the real Edge Function code against a stand-in Supabase and a stand-in Telegram. No network. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { stripTypeScriptTypes } = require("node:module");

const source = fs.readFileSync(path.join(__dirname, "../supabase/functions/telegram-ads/index.ts"), "utf8");
const skip = stripTypeScriptTypes ? false : "needs Node 22.13 or newer";
const KEY = Buffer.alloc(32, 7).toString("base64");
const TOKEN = "stand-in-token-0123456789";
const ORIGIN = "https://fatkhullokh-sudo.github.io";

function setup({ telegram, key = KEY } = {}) {
  const rows = new Map(), calls = [], env = {
    SUPABASE_URL: "http://supabase.test", SUPABASE_ANON_KEY: "anon", SUPABASE_SERVICE_ROLE_KEY: "service",
    TELEGRAM_ADS_ENCRYPTION_KEY: key,
  };
  const createClient = () => ({
    auth: { getUser: async (jwt) => jwt.startsWith("user-") ? { data: { user: { id: jwt } } } : { data: {}, error: new Error("expired") } },
    from: () => ({
      upsert: async (row) => { rows.set(row.user_id, row); return {}; },
      delete: () => ({ eq: async (_, id) => { rows.delete(id); return {}; } }),
      update: (patch) => ({ eq: async (_, id) => { Object.assign(rows.get(id), patch); return {}; } }),
      select: () => ({ eq: (_, id) => ({ maybeSingle: async () => ({ data: rows.get(id) || null }) }) }),
    }),
  });
  const answers = {
    getCurrentAccount: { ok: true, result: { account_id: "acc1", title: "Shop", currency: "TON", remaining_budget: 5 } },
    getAdsList: { ok: true, result: { total_count: 0, ads: [] } },
  };
  const fetch = async (url, options) => {
    const method = url.split("/").pop();
    calls.push({ url, method, options });
    const answer = telegram?.(method) ?? answers[method];
    if (answer instanceof Error) throw answer;
    return new Response(typeof answer === "string" ? answer : JSON.stringify(answer), { status: answer.status || 200 });
  };
  let handler;
  const code = stripTypeScriptTypes(source.replace(/^import .*$/m, ""));
  new Function("createClient", "Deno", "fetch", code)(createClient, { env: { get: (n) => env[n] }, serve: (f) => { handler = f; } }, fetch);
  const send = async (body, { user = "user-1", origin = ORIGIN } = {}) => {
    const headers = { Origin: origin };
    if (user) headers.Authorization = "Bearer " + user;
    const response = await handler(new Request("http://fn.test", { method: "POST", headers, body: JSON.stringify(body) }));
    return { status: response.status, body: await response.json() };
  };
  return { send, rows, calls, env };
}
const connect = { action: "connect", token: TOKEN };

test("connect checks the token with Telegram and stores it encrypted", { skip }, async () => {
  const { send, rows, calls } = setup();
  const reply = await send(connect);
  assert.equal(reply.status, 200);
  assert.equal(calls[0].url, "https://promoteapi.telegram.org/getCurrentAccount");
  assert.equal(calls[0].options.headers.Authorization, "Bearer " + TOKEN);
  assert.ok(!JSON.stringify([...rows.values()]).includes(TOKEN));
  assert.ok(!JSON.stringify(reply.body).includes(TOKEN));
  assert.equal(reply.body.account.spent_budget, null);
});

test("refresh reads account and ads and sends no offset", { skip }, async () => {
  const { send, calls } = setup({ telegram: (m) => m === "getAdsList" ? { ok: true, result: { total_count: 70, ads: [{ ad_id: 9, title: "A", status: "active", views: 3 }] } } : null });
  await send(connect);
  const reply = await send({ action: "sync" });
  assert.equal(reply.status, 200);
  assert.equal(reply.body.total_count, 70);
  assert.equal(reply.body.ads[0].clicks, null);
  assert.deepEqual(JSON.parse(calls.find((c) => c.method === "getAdsList").options.body), { limit: 50 });
  assert.deepEqual([...new Set(calls.map((c) => c.method))].sort(), ["getAdsList", "getCurrentAccount"]);
});

test("an empty ad list is a success", { skip }, async () => {
  const { send } = setup();
  await send(connect);
  assert.deepEqual((await send({ action: "sync" })).body.ads, []);
});

test("a rejected token is reported and nothing is stored", { skip }, async () => {
  const { send, rows } = setup({ telegram: () => ({ ok: false, error: "ACCESS_TOKEN_INVALID" }) });
  const reply = await send(connect);
  assert.deepEqual([reply.status, reply.body.error], [422, "telegram_invalid_token"]);
  assert.equal(rows.size, 0);
});

test("Telegram failures get safe error codes", { skip }, async () => {
  const cases = [
    [new Error("offline"), 502, "telegram_unavailable"],
    ["<html>bad gateway</html>", 502, "telegram_bad_response"],
    [{ ok: false, error: "SOMETHING_ELSE" }, 502, "telegram_api_error"],
    [{ ok: false, error: "FLOOD_WAIT_30" }, 429, "telegram_rate_limited"],
  ];
  for (const [answer, status, error] of cases) {
    const reply = await setup({ telegram: () => answer }).send(connect);
    assert.deepEqual([reply.status, reply.body.error], [status, error]);
  }
});

test("missing or expired session, wrong origin and unknown actions are refused", { skip }, async () => {
  const { send, calls } = setup();
  assert.equal((await send(connect, { user: null })).status, 401);
  assert.equal((await send(connect, { user: "expired" })).body.error, "signin_required");
  assert.equal((await send(connect, { origin: "https://evil.example" })).status, 403);
  assert.equal((await send({ action: "createAd" })).status, 400);
  assert.equal(calls.length, 0);
});

test("disconnect removes only this user's token, after which refresh says not connected", { skip }, async () => {
  const { send, rows, env } = setup();
  await send(connect);
  await send(connect, { user: "user-2" });
  delete env.TELEGRAM_ADS_ENCRYPTION_KEY; // removal must not depend on the secret
  assert.equal((await send({ action: "disconnect" })).status, 200);
  assert.deepEqual([...rows.keys()], ["user-2"]);
  assert.equal((await send({ action: "sync" })).body.error, "not_connected");
});

test("missing and changed encryption secrets are reported", { skip }, async () => {
  assert.equal((await setup({ key: "" }).send(connect)).body.error, "server_not_configured");
  const { send, env } = setup();
  await send(connect);
  env.TELEGRAM_ADS_ENCRYPTION_KEY = Buffer.alloc(32, 8).toString("base64");
  const reply = await send({ action: "sync" });
  assert.deepEqual([reply.status, reply.body.error], [409, "reconnect_required"]);
});
