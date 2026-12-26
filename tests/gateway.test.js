const test = require("node:test");
const assert = require("node:assert");
const load = () => import("../supabase/functions/ai-gateway/gateway.mjs");

const SECRET = Buffer.alloc(32, 7).toString("base64");
function memory() {
  const rows = [], used = new Map();
  return { rows, store: {
    list: async (owner) => rows.filter((r) => r.user_id === owner),
    insert: async (r) => { const row = { id: `c${rows.length + 1}`, is_default: false, daily_limit: 2, status: "untested", ...r }; rows.push(row); return { ...row }; },
    update: async (id, change) => Object.assign(rows.find((r) => r.id === id), change),
    remove: async (id) => rows.splice(rows.findIndex((r) => r.id === id), 1),
    setDefault: async (owner, id) => rows.filter((r) => r.user_id === owner).forEach((r) => (r.is_default = r.id === id)),
    take: async (id) => { const n = used.get(id) || 0; if (n >= rows.find((r) => r.id === id).daily_limit) return false; used.set(id, n + 1); return true; },
    tokens: async () => {}, usage: async () => new Map(),
  } };
}
async function setup(reply = { choices: [{ message: { content: "hi" } }] }, status = 200) {
  const g = await load(), m = memory(), calls = [];
  const fetch = async (url, options) => { calls.push({ url, options }); return { ok: status < 300, status, json: async () => reply }; };
  const as = async (userId) => ({ userId, key: await g.masterKey(SECRET), store: m.store, fetch, accountData: async () => ({ orders: ["mine"] }) });
  return { g, m, calls, me: await as("u1"), other: await as("u2") };
}
const connect = { action: "connect", provider: "openai", model: "m", apiKey: "sk-secret-123456" };

test("the key is stored encrypted and never returned", async () => {
  const { g, m, me } = await setup();
  const made = await g.handle(me, connect);
  const listed = await g.handle(me, { action: "list" });
  assert.equal(made.status, 200);
  assert.ok(!JSON.stringify([made.body, listed.body, m.rows]).includes("sk-secret"));
  assert.equal(listed.body.connections[0].key_hint, "3456");
  assert.equal(await g.unseal(me.key, m.rows[0]), "sk-secret-123456");
  await assert.rejects(g.unseal(me.key, { ...m.rows[0], user_id: "u2" }));
});

test("another person cannot use, change or remove a connection", async () => {
  const { g, calls, me, other } = await setup();
  const id = (await g.handle(me, connect)).body.connection.id;
  for (const action of ["ask", "test", "models", "update", "remove"]) {
    assert.equal((await g.handle(other, { action, id, question: "q" })).status, 404, action);
  }
  assert.equal(calls.length, 0);
});

test("the daily limit stops requests before the provider is called", async () => {
  const { g, calls, me } = await setup();
  await g.handle(me, connect);
  const ask = { action: "ask", question: "q" };
  assert.equal((await g.handle(me, ask)).body.answer, "hi");
  await g.handle(me, ask);
  assert.deepEqual((await g.handle(me, ask)).body, { error: "daily_limit" });
  assert.equal(calls.length, 2);
});

test("account data is sent only when asked for", async () => {
  const { g, calls, me } = await setup();
  await g.handle(me, connect);
  await g.handle(me, { action: "ask", question: "q" });
  await g.handle(me, { action: "ask", question: "q", includeAccount: true });
  assert.ok(!calls[0].options.body.includes("mine"));
  assert.ok(calls[1].options.body.includes("mine"));
  assert.equal(calls[0].options.redirect, "error");
});

test("provider errors are renamed, unknown providers refused, and sign-in is required", async () => {
  const { g, me } = await setup({ error: "sk-secret-123456 is wrong" }, 401);
  await g.handle(me, connect);
  assert.deepEqual((await g.handle(me, { action: "test" })).body, { error: "provider_key" });
  assert.equal((await g.handle(me, { ...connect, provider: "evil" })).status, 400);
  assert.equal((await g.handle({ ...me, userId: undefined }, connect)).status, 401);
  assert.equal((await g.handle({ ...me, key: null }, connect)).status, 503);
  assert.equal(await g.masterKey("short"), null);
});

test("an OpenRouter sign-in code becomes an encrypted connection", async () => {
  const { g, m, calls, me } = await setup({ key: "sk-or-v1-abcdef123456" });
  const made = await g.handle(me, { action: "openrouter", code: "c", verifier: "v" });
  assert.equal(calls[0].url, "https://openrouter.ai/api/v1/auth/keys");
  assert.ok(!JSON.stringify([made.body, m.rows]).includes("sk-or-v1"));
});
