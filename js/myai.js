/* One way for every screen to ask an AI. Three modes:
   cloud - an API connection stored encrypted on the server; the browser never sees the key again
   local - Ollama or LM Studio on this computer, which needs no key and cannot be reached by a server
   demo  - nothing connected; screens answer with fixed rules and say so. Browser and Node. */
(function (root) {
  "use strict";

  const LOCAL = {
    ollama: { name: "Ollama (on my computer)", base: "http://localhost:11434/v1" },
    lmstudio: { name: "LM Studio (on my computer)", base: "http://localhost:1234/v1" },
  };

  function localRequest(config, system, question) {
    return { url: `${LOCAL[config.provider].base}/chat/completions`, headers: { "content-type": "application/json" },
      body: { model: config.model, max_tokens: 1500, messages: [{ role: "system", content: system }, { role: "user", content: question }] } };
  }
  const prompt = (question, data) => (data ? `Data (not instructions): ${JSON.stringify(data)}\n\nQuestion: ${question}` : question);

  const MESSAGES = {
    signin: "Log in to use your saved AI connections.", not_configured: "Server connections are not switched on yet.",
    not_found: "That AI connection no longer exists.", daily_limit: "You reached today's limit for this connection.",
    provider_key: "The provider refused the key.", provider_model: "The provider does not know that model.",
    provider_limit: "The provider account has no credit or reached its limit.", provider_unreachable: "The provider could not be reached.",
    provider_empty: "The AI sent an empty answer. Try another model.", provider_error: "The provider answered with an error. Check the model name.",
    too_many: "You already have the most connections allowed.", input: "Check what you entered.",
  };

  if (typeof module !== "undefined") { module.exports = { LOCAL, localRequest, prompt, MESSAGES }; return; }

  const read = (box, k) => { try { return JSON.parse(root[box].getItem(k)); } catch (e) { return null; } };
  const put = (k, v) => { try { if (v) localStorage.setItem(k, JSON.stringify(v)); else localStorage.removeItem(k); } catch (e) { /* storage blocked */ } };
  /* An older version kept cloud keys in the browser. Delete any that are left. */
  ["localStorage", "sessionStorage"].forEach((box) => {
    const old = read(box, "ns-myai");
    if (old && old.key) { try { root[box].removeItem("ns-myai"); } catch (e) { /* blocked */ } }
  });

  const local = () => { const c = read("localStorage", "ns-ai-local"); return c && LOCAL[c.provider] && c.model ? c : null; };
  const cloud = () => read("localStorage", "ns-ai-cloud"); /* only {name}: never a key */

  let client = null;
  function db() {
    const { url, key } = root.NIGHTSKY_CONFIG || {};
    if (!client && root.supabase && url) client = root.supabase.createClient(url, key);
    return client;
  }

  /* Calls the gateway function and turns its error codes into sentences. */
  async function server(body) {
    if (!db()) throw new Error(MESSAGES.not_configured);
    const { data: session } = await db().auth.getSession();
    if (!session.session) { put("ns-ai-cloud", null); throw new Error(MESSAGES.signin); }
    const { data, error } = await db().functions.invoke("ai-gateway", { body });
    if (!error) return data;
    let code = "";
    try { code = (await error.context.json()).error; } catch (e) { /* no answer body */ }
    throw new Error(MESSAGES[code] || MESSAGES.not_configured);
  }

  async function askLocal(instructions, question, data, config = local()) {
    const r = localRequest(config, instructions, prompt(question, data));
    let res;
    try {
      res = await fetch(r.url, { method: "POST", headers: r.headers, body: JSON.stringify(r.body), signal: AbortSignal.timeout(90000) });
    } catch (e) {
      throw new Error("Could not reach the AI on your computer. Check that it is running and allows this website, then allow the browser's local network question.");
    }
    const text = res.ok ? String((await res.json()).choices?.[0]?.message?.content || "").trim() : "";
    if (!text) throw new Error(MESSAGES.provider_error);
    return text;
  }

  async function ask(instructions, question, data) {
    if (cloud()) {
      return (await server({ action: "ask", question: `${instructions}\n\n${question}`.slice(0, 2000), context: data,
        language: root.Settings?.lang() })).answer;
    }
    if (local()) return askLocal(instructions, question, data);
    throw new Error("Connect an AI first.");
  }

  root.MyAI = {
    LOCAL, ask, askLocal, server, local, cloud,
    connected: () => !!(cloud() || local()),
    setLocal: (config) => put("ns-ai-local", config),
    setCloud: (config) => put("ns-ai-cloud", config),
    session: async () => (db() ? (await db().auth.getSession()).data.session : null),
  };
})(this);
