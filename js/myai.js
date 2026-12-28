/* "Connect AI": people plug in their own AI. Questions go straight from their browser to that AI. Browser and Node. */
(function (root) {
  "use strict";

  const PROVIDERS = {
    gemini: { name: "Google Gemini", base: "https://generativelanguage.googleapis.com/v1beta", model: "gemini-3.8-flash", needsKey: true },
    openai: { name: "ChatGPT (OpenAI)", base: "https://api.openai.com/v1", model: "", needsKey: true },
    claude: { name: "Claude (Anthropic)", base: "https://api.anthropic.com/v1", model: "claude-haiku-5-5", needsKey: true },
    ollama: { name: "Ollama (on my computer)", base: "http://localhost:11434/v1", model: "", local: true },
    lmstudio: { name: "LM Studio (on my computer)", base: "http://localhost:1234/v1", model: "", local: true },
    custom: { name: "Other (OpenAI-compatible)", base: "", model: "", editable: true },
  };

  /* https anywhere; plain http only for this computer, so a key never crosses a network unprotected. */
  function baseUrl(config) {
    const p = PROVIDERS[config.provider];
    if (!p) return null;
    let url;
    try { url = new URL(p.editable ? config.base : p.base); } catch (e) { return null; }
    const here = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (url.protocol !== "https:" && !(url.protocol === "http:" && here)) return null;
    return (url.origin + url.pathname).replace(/\/+$/, "");
  }

  function headers(config) {
    const key = config.key || "";
    if (config.provider === "gemini") return { "x-goog-api-key": key };
    if (config.provider === "claude") {
      return { "x-api-key": key, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" };
    }
    return key ? { Authorization: `Bearer ${key}` } : {};
  }

  function request(config, system, question) {
    const base = baseUrl(config);
    const json = { ...headers(config), "content-type": "application/json" };
    if (config.provider === "gemini") {
      return { url: `${base}/models/${encodeURIComponent(config.model)}:generateContent`, headers: json,
        body: { system_instruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: [{ text: question }] }] } };
    }
    if (config.provider === "claude") {
      return { url: `${base}/messages`, headers: json,
        body: { model: config.model, max_tokens: 2000, system, messages: [{ role: "user", content: question }] } };
    }
    const body = { model: config.model, messages: [{ role: "system", content: system }, { role: "user", content: question }] };
    body[config.provider === "openai" ? "max_completion_tokens" : "max_tokens"] = 2000;
    return { url: `${base}/chat/completions`, headers: json, body };
  }

  function answer(config, data) {
    let text;
    if (config.provider === "gemini") text = data?.candidates?.[0]?.content?.parts?.filter((p) => !p.thought).map((p) => p.text || "").join("");
    else if (config.provider === "claude") text = data?.content?.filter((p) => p.type === "text").map((p) => p.text).join("");
    else text = data?.choices?.[0]?.message?.content;
    return String(text || "").trim();
  }

  function models(config, data) {
    if (config.provider === "gemini") {
      return (data?.models || []).filter((m) => (m.supportedGenerationMethods || []).includes("generateContent"))
        .map((m) => m.name.replace(/^models\//, ""));
    }
    return (data?.data || []).map((m) => m.id);
  }

  if (typeof module !== "undefined") { module.exports = { PROVIDERS, baseUrl, headers, request, answer, models }; return; }

  const STORE = "ns-myai";
  const readFrom = (box) => { try { return JSON.parse(root[box].getItem(STORE)); } catch (e) { return null; } };
  const load = () => {
    const c = readFrom("sessionStorage") || readFrom("localStorage");
    return c && PROVIDERS[c.provider] ? c : null;
  };
  const forget = () => ["sessionStorage", "localStorage"].forEach((box) => { try { root[box].removeItem(STORE); } catch (e) { /* blocked */ } });
  let current = load();
  const listeners = [];

  async function call(config, url, options) {
    let res;
    try {
      res = await fetch(url, { ...options, signal: AbortSignal.timeout(90000) });
    } catch (e) {
      throw new Error(PROVIDERS[config.provider].local
        ? "Could not reach the AI on your computer. Check that it is running and allows this website, then allow the browser's local network question."
        : "Could not reach the AI service. Check your internet connection and the address.");
    }
    if (res.status === 401 || res.status === 403) throw new Error("The AI refused the request. Check the key or the website permission.");
    if (res.status === 404) throw new Error("That model or address was not found. Press Find models.");
    if (res.status === 429) throw new Error("The AI account reached its limit. Try again later.");
    if (!res.ok) throw new Error("The AI answered with an error. Check the model name.");
    return res.json();
  }

  async function ask(system, question, config = current) {
    if (!config) throw new Error("Connect an AI first.");
    const r = request(config, system, question);
    const text = answer(config, await call(config, r.url, { method: "POST", headers: r.headers, body: JSON.stringify(r.body) }));
    if (!text) throw new Error("The AI sent an empty answer. Try another model.");
    return text;
  }

  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text || "" }, props);
  const own = (node) => { node.setAttribute("data-no-i18n", ""); return node; };
  const field = (label, input) => { const l = el("label"); l.append(el("span", label), input); return l; };

  /* The home page has the button in its markup already; elsewhere it is created here. */
  const openButton = document.querySelector("button.ai-connect") || el("button", "", { type: "button", className: "ai-connect" });
  const dialog = el("dialog", "", { className: "myai" });
  const provider = own(el("select"));
  provider.append(...Object.entries(PROVIDERS).map(([id, p]) => el("option", p.name, { value: id })));
  const base = el("input", "", { type: "url", placeholder: "https://example.com/v1" });
  const key = el("input", "", { type: "password", autocomplete: "off", spellcheck: false });
  const model = el("input", "", { autocomplete: "off", spellcheck: false });
  model.setAttribute("list", "myaiModels");
  const list = own(el("datalist", "", { id: "myaiModels" }));
  const remember = el("input", "", { type: "checkbox" });
  const help = el("div", "", { className: "help" });
  const status = el("p", "", { className: "status" });
  status.setAttribute("role", "status");
  const rows = { base: field("Server address", base), key: field("API key", key), model: field("Model", model) };
  const rememberRow = el("label", "", { className: "check" });
  rememberRow.append(remember, el("span", "Remember on this device (only on your own computer)"));
  const find = el("button", "Find models", { type: "button" });
  const connect = el("button", "Test and connect", { type: "button", className: "go" });
  const disconnect = el("button", "Disconnect", { type: "button" });
  const close = el("button", "Close", { type: "button" });
  const actions = el("div", "", { className: "actions" });
  actions.append(connect, find, disconnect, close);
  dialog.append(el("h2", "Connect your own AI", { id: "myaiTitle" }),
    el("p", "Your questions go from this browser straight to the AI you choose. NightSky's server never sees your key."),
    field("AI", provider), rows.base, rows.key, rows.model, list, help, rememberRow, status, actions);

  const form = () => ({ provider: provider.value, base: base.value.trim(), key: key.value.trim(), model: model.value.trim() });
  const say = (text) => { status.textContent = text; };

  function explain() {
    const p = PROVIDERS[provider.value];
    rows.base.hidden = !p.editable;
    rows.key.hidden = !!p.local;
    help.replaceChildren();
    if (p.needsKey) {
      help.append(el("p", "You need an API key from the provider. A ChatGPT Plus or Gemini app subscription is not an API key."),
        el("p", "Use a key with a spending limit. Anyone using this browser could read it."));
    } else if (provider.value === "ollama") {
      help.append(el("p", "Start Ollama with this setting, so it accepts this website:"), own(el("code", `OLLAMA_ORIGINS=${location.origin}`)),
        el("p", "If the browser asks to access devices on your local network, choose Allow. Safari and iPhones block this."));
    } else if (provider.value === "lmstudio") {
      help.append(el("p", "In LM Studio, start the local server and switch on CORS."),
        el("p", "If the browser asks to access devices on your local network, choose Allow. Safari and iPhones block this."));
    }
  }

  function paint() {
    openButton.replaceChildren(...(current
      ? [own(el("span", `AI: ${PROVIDERS[current.provider].name}`))]
      : [el("span", "Connect AI")]));
    disconnect.hidden = !current;
    listeners.forEach((f) => f(current));
  }

  /* A key typed for one service must never be sent to another. */
  provider.onchange = () => {
    key.value = base.value = "";
    model.value = PROVIDERS[provider.value].model;
    list.replaceChildren();
    say("");
    explain();
  };
  base.oninput = () => { key.value = ""; };

  function ready(config, needModel) {
    if (!baseUrl(config)) { say("Enter an address that starts with https://"); return false; }
    if (PROVIDERS[config.provider].needsKey && !config.key) { say("Paste your API key first."); return false; }
    if (needModel && !config.model) { say("Enter a model name, or press Find models."); return false; }
    return true;
  }

  async function busy(work) {
    find.disabled = connect.disabled = true;
    say("Checking...");
    try { await work(); }
    catch (e) { say(e.message); }
    find.disabled = connect.disabled = false;
  }

  find.onclick = () => {
    const config = form();
    if (!ready(config)) return;
    busy(async () => {
      const found = models(config, await call(config, `${baseUrl(config)}/models`, { headers: headers(config) }));
      list.replaceChildren(...found.map((m) => el("option", "", { value: m })));
      if (!found.length) return say("No models found.");
      if (!config.model) model.value = found[0];
      say("Models found. Clear the model box to see the list.");
    });
  };

  connect.onclick = () => {
    const config = form();
    if (!ready(config, true)) return;
    busy(async () => {
      await ask("Reply with the single word OK.", "Are you there?", config);
      /* The form may have changed while waiting; save only what was tested. */
      forget();
      try { root[remember.checked ? "localStorage" : "sessionStorage"].setItem(STORE, JSON.stringify(config)); }
      catch (e) { /* storage blocked: stays connected until the page closes */ }
      current = config;
      paint();
      say("Connected.");
    });
  };

  disconnect.onclick = () => { forget(); current = null; key.value = ""; paint(); say("Disconnected. The key was removed."); };
  close.onclick = () => dialog.close();

  function open() {
    const c = current || { provider: "gemini", model: PROVIDERS.gemini.model };
    provider.value = c.provider;
    base.value = c.base || "";
    key.value = c.key || "";
    model.value = c.model || "";
    remember.checked = !!readFrom("localStorage");
    say("");
    explain();
    dialog.showModal();
  }
  openButton.onclick = open;

  dialog.setAttribute("aria-labelledby", "myaiTitle");
  document.body.append(dialog);
  (document.querySelector(".side-foot") || document.getElementById("menu"))?.prepend(openButton);
  paint();

  root.MyAI = {
    ask, open,
    connected: () => !!current,
    name: () => (current ? PROVIDERS[current.provider].name : ""),
    onChange: (f) => { listeners.push(f); f(current); },
  };
})(this);
