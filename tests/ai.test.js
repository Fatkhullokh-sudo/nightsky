const test = require("node:test");
const assert = require("node:assert");
const load = () => import("../supabase/functions/advisor/provider.mjs");
const env = (values) => (name) => values[name];

test("the old Anthropic secret still works", async () => {
  const { settings, request } = await load();
  const s = settings(env({ ANTHROPIC_API_KEY: "k" }));
  assert.equal(s.provider, "anthropic");
  assert.equal(request(s, "a", "b").url, "https://api.anthropic.com/v1/messages");
});

test("Gemini and custom services use the chat completions shape", async () => {
  const { settings, request, answer } = await load();
  const g = settings(env({ AI_PROVIDER: "gemini", AI_API_KEY: "k" }));
  const call = request(g, "rules", "question");
  assert.ok(call.url.endsWith("/v1beta/openai/chat/completions"));
  assert.equal(call.body.messages[0].role, "system");
  assert.equal(answer(g, { choices: [{ message: { content: " hi " } }] }), "hi");
  const c = settings(env({ AI_PROVIDER: "custom", AI_API_KEY: "k", AI_MODEL: "m", AI_BASE_URL: "https://example.com/v1/" }));
  assert.equal(request(c, "a", "b").url, "https://example.com/v1/chat/completions");
});

test("incomplete or unsafe settings switch the advisor off", async () => {
  const { settings } = await load();
  assert.equal(settings(env({})), null);
  assert.equal(settings(env({ AI_PROVIDER: "gemini" })), null);
  assert.equal(settings(env({ AI_PROVIDER: "gemini", ANTHROPIC_API_KEY: "k" })), null);
  assert.equal(settings(env({ AI_PROVIDER: "openai", AI_API_KEY: "k" })), null);
  assert.equal(settings(env({ AI_PROVIDER: "custom", AI_API_KEY: "k", AI_MODEL: "m", AI_BASE_URL: "http://x.test" })), null);
  assert.equal(settings(env({ AI_PROVIDER: "toString", AI_API_KEY: "k" })), null);
});
