const test = require("node:test");
const assert = require("node:assert");
const AI = require("../js/myai.js");

test("plain http is allowed only for this computer", () => {
  assert.equal(AI.baseUrl({ provider: "custom", base: "http://example.com/v1" }), null);
  assert.equal(AI.baseUrl({ provider: "custom", base: "http://localhost.evil.com/v1" }), null);
  assert.equal(AI.baseUrl({ provider: "custom", base: "https://example.com/v1/" }), "https://example.com/v1");
  assert.equal(AI.baseUrl({ provider: "ollama" }), "http://localhost:11434/v1");
});

test("a fixed provider ignores a typed address, so its key cannot be redirected", () => {
  const r = AI.request({ provider: "openai", base: "https://evil.example", key: "k", model: "m" }, "s", "q");
  assert.equal(r.url, "https://api.openai.com/v1/chat/completions");
});

test("each provider gets its own request shape and answer", () => {
  const g = { provider: "gemini", key: "k", model: "m" };
  assert.ok(AI.request(g, "s", "q").url.endsWith("/models/m:generateContent"));
  assert.ok(!AI.request(g, "s", "q").url.includes("k="));
  assert.equal(AI.answer(g, { candidates: [{ content: { parts: [{ text: "hm", thought: true }, { text: " hi " }] } }] }), "hi");
  const c = { provider: "claude", key: "k", model: "m" };
  assert.equal(AI.request(c, "s", "q").headers["anthropic-dangerous-direct-browser-access"], "true");
  assert.equal(AI.answer(c, { content: [{ type: "text", text: "hi" }] }), "hi");
  const o = { provider: "ollama", model: "m" };
  assert.equal(AI.request(o, "s", "q").headers.Authorization, undefined);
  assert.equal(AI.answer(o, {}), "");
  assert.deepEqual(AI.models(o, { data: [{ id: "a" }] }), ["a"]);
});
