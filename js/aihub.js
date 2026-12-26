/* The AI connections screen. Keys are typed once, sent to the gateway and cleared from the page. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text ?? "" }, props);
  const own = (n) => { n.setAttribute("data-no-i18n", ""); return n; };
  const button = (label, onclick) => el("button", label, { type: "button", onclick });
  const say = (text) => ($("aiStatus").textContent = text);
  const PROVIDERS = { openai: ["OpenAI", ""], anthropic: ["Anthropic Claude", "claude-haiku-5-5"], gemini: ["Google Gemini", "gemini-3.8-flash"],
    groq: ["Groq", ""], deepseek: ["DeepSeek", ""], openrouter: ["OpenRouter", "openrouter/auto"] };

  Object.entries(PROVIDERS).forEach(([id, [name]]) => $("cProvider").append(own(el("option", name, { value: id }))));
  $("cProvider").onchange = () => { $("cKey").value = ""; $("cModel").value = PROVIDERS[$("cProvider").value][1]; };
  $("cProvider").onchange();

  async function run(body, done) {
    say("Checking...");
    try {
      const result = await MyAI.server(body);
      say(done || "");
      await load();
      return result;
    } catch (e) {
      say(e.message);
      await load(true);
      return null;
    }
  }

  function card(c) {
    const li = el("li", "", { className: "conn" });
    const head = el("div", "", { className: "conn-head" });
    head.append(own(el("h3", c.label)), el("span", { ok: "Tested", failed: "Test failed", untested: "Not tested" }[c.status], { className: c.status === "ok" ? "state on" : "state" }));
    if (c.is_default) head.append(el("span", "Default", { className: "tag" }));
    const facts = el("p", "", { className: "soft" });
    facts.append(own(el("span", `${PROVIDERS[c.provider][0]} · ${c.model} · ••••${c.key_hint}`)));
    const usage = el("p", "", { className: "soft" });
    usage.append(el("span", "Today"), ` ${c.today}/${c.daily_limit}. `, el("span", "Tokens"), ` ${c.input_tokens} + ${c.output_tokens}`);

    const field = (label, input) => { const l = el("label"); l.append(el("span", label), input); return l; };
    const model = own(el("input", "", { value: c.model, maxLength: 120 }));
    model.setAttribute("list", `models-${c.id}`);
    const options = own(el("datalist", "", { id: `models-${c.id}` }));
    const limit = el("input", "", { type: "number", min: 1, max: 500, value: c.daily_limit });
    const key = el("input", "", { type: "password", autocomplete: "off" });
    const edit = el("details");
    const row = el("div", "", { className: "conn-actions" });
    row.append(button("Load models", async () => {
      const result = await MyAI.server({ action: "models", id: c.id }).catch((e) => say(e.message));
      if (result) { options.replaceChildren(...result.models.map((m) => el("option", "", { value: m }))); say("Models loaded."); }
    }), button("Save changes", () => {
      const body = { action: "update", id: c.id, model: model.value.trim(), daily_limit: +limit.value };
      if (model.value.trim() === c.model) delete body.model;
      if (key.value) body.apiKey = key.value.trim();
      key.value = "";
      run(body, "Saved.");
    }));
    edit.append(el("summary", "Change model, limit or key"), field("Model", model), options, field("Requests per day", limit), field("New API key (leave empty to keep)", key), row);

    const actions = el("div", "", { className: "conn-actions" });
    actions.append(button("Test", () => run({ action: "test", id: c.id }, "The connection works.")));
    if (!c.is_default) actions.append(button("Make default", () => run({ action: "update", id: c.id, is_default: true }, "Saved.")));
    actions.append(button("Disconnect", async () => {
      if (await UI.confirm("Delete this connection and its stored key?", c.label, "Disconnect")) run({ action: "remove", id: c.id }, "Disconnected.");
    }));
    li.append(head, facts, usage, actions, edit);
    return li;
  }

  async function load(keepMessage) {
    const session = await MyAI.session().catch(() => null);
    $("signedOut").hidden = !!session;
    $("signedIn").hidden = !session;
    if (!session) { MyAI.setCloud(null); return mode(); }
    try {
      const { connections } = await MyAI.server({ action: "list" });
      const main = connections.find((c) => c.is_default);
      MyAI.setCloud(main ? { name: main.label } : null);
      $("connList").replaceChildren(...(connections.length ? connections.map(card) : [el("li", "No API connections yet.")]));
      $("serverOff").hidden = true;
    } catch (e) {
      $("serverOff").hidden = false;
      MyAI.setCloud(null);
      if (!keepMessage) say(e.message);
    }
    mode();
  }

  function mode() {
    const c = MyAI.cloud(), l = MyAI.local();
    $("aiMode").replaceChildren(...(c ? [el("span", "Screens now use"), own(el("b", ` ${c.name}`))]
      : l ? [el("span", "Screens now use"), own(el("b", ` ${MyAI.LOCAL[l.provider].name} · ${l.model}`))]
      : [el("span", "Demo mode: no AI connected. Answers come from fixed rules.")]));
  }

  $("addConn").onsubmit = async (e) => {
    e.preventDefault();
    const body = { action: "connect", provider: $("cProvider").value, label: $("cLabel").value.trim(), model: $("cModel").value.trim(), apiKey: $("cKey").value.trim() };
    if (!body.model || body.apiKey.length < 8) return say("Enter a model and an API key.");
    $("cKey").value = "";
    await run(body, "Connected. Press Test to check the key.");
  };

  /* OpenRouter's official sign-in (PKCE). The code is exchanged on the server. */
  const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  $("orSignIn").onclick = async () => {
    const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
    sessionStorage.setItem("ns-or", verifier);
    const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
    location.assign(`https://openrouter.ai/auth?${new URLSearchParams({ callback_url: location.origin + location.pathname, code_challenge: challenge, code_challenge_method: "S256" })}`);
  };
  async function finishSignIn() {
    const code = new URLSearchParams(location.search).get("code");
    const verifier = sessionStorage.getItem("ns-or");
    if (!code) return;
    history.replaceState(null, "", location.pathname);
    sessionStorage.removeItem("ns-or");
    if (verifier) await run({ action: "openrouter", code, verifier }, "Connected through OpenRouter.");
  }

  /* Local models */
  const saved = MyAI.local();
  if (saved) { $("lProvider").value = saved.provider; $("lModel").value = saved.model; }
  const origin = () => ($("lHelp").textContent = $("lProvider").value === "ollama" ? `OLLAMA_ORIGINS=${location.origin}` : "LM Studio: Local Server → CORS");
  $("lProvider").onchange = origin;
  origin();
  $("addLocal").onsubmit = async (e) => {
    e.preventDefault();
    const config = { provider: $("lProvider").value, model: $("lModel").value.trim() };
    if (!config.model) return say("Enter a model name.");
    say("Checking...");
    try {
      await MyAI.askLocal("Reply with the single word OK.", "Are you there?", null, config);
      MyAI.setLocal(config);
      say("The connection works.");
    } catch (err) { say(err.message); }
    mode();
  };
  $("lOff").onclick = () => { MyAI.setLocal(null); say("Disconnected."); mode(); };

  load().then(finishSignIn);
})();
