const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const AI = require("../js/myai.js");

test("the browser only calls AI programs on this computer", () => {
  Object.values(AI.LOCAL).forEach((p) => assert.equal(new URL(p.base).hostname, "localhost"));
  const r = AI.localRequest({ provider: "ollama", model: "m" }, "s", AI.prompt("q", { a: 1 }));
  assert.equal(r.headers.Authorization, undefined);
  assert.ok(r.body.messages[1].content.includes('{"a":1}'));
});

test("no frontend file can call a cloud AI or keep its key", () => {
  for (const f of fs.readdirSync("js").filter((x) => x.endsWith(".js"))) {
    const code = fs.readFileSync(`js/${f}`, "utf8");
    assert.ok(!/api\.openai\.com|api\.anthropic\.com|generativelanguage|api\.groq\.com|api\.deepseek\.com|x-api-key|x-goog-api-key/.test(code), f);
  }
});
