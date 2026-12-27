/* Which AI model answers. Chosen with secrets set in Supabase, so no code change is needed.
   AI_PROVIDER: anthropic | gemini | openai | custom (any service with an OpenAI-style chat API)
   AI_API_KEY, AI_MODEL, and for "custom" AI_BASE_URL. */
const PRESETS = {
  anthropic: { base: "https://api.anthropic.com/v1", model: "claude-haiku-5-5" },
  gemini: { base: "https://generativelanguage.googleapis.com/v1beta/openai", model: "gemini-3.8-flash" },
  openai: { base: "https://api.openai.com/v1", model: "" },
  custom: { base: "", model: "" },
};

/* Returns null when the settings are incomplete. */
export function settings(env) {
  const provider = (env("AI_PROVIDER") || "anthropic").trim().toLowerCase();
  if (!Object.hasOwn(PRESETS, provider)) return null;
  const preset = PRESETS[provider];
  /* The older ANTHROPIC_API_KEY secret keeps working. */
  const key = env("AI_API_KEY") || (provider === "anthropic" ? env("ANTHROPIC_API_KEY") : "");
  const model = env("AI_MODEL") || preset.model;
  const base = (provider === "custom" ? env("AI_BASE_URL") || "" : preset.base).replace(/\/+$/, "");
  if (!key || !model || !base.startsWith("https://")) return null;
  return { provider, key, model, base };
}

/** @returns {{ url: string, headers: Record<string, string>, body: object }} */
export function request(s, system, user) {
  if (s.provider === "anthropic") {
    return {
      url: `${s.base}/messages`,
      headers: { "x-api-key": s.key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: { model: s.model, max_tokens: 900, system, messages: [{ role: "user", content: user }] },
    };
  }
  /* Some models think before answering and count that in the limit, so it is generous. */
  const limit = s.provider === "openai" ? "max_completion_tokens" : "max_tokens";
  return {
    url: `${s.base}/chat/completions`,
    headers: { authorization: `Bearer ${s.key}`, "content-type": "application/json" },
    body: { model: s.model, [limit]: 3000, messages: [{ role: "system", content: system }, { role: "user", content: user }] },
  };
}

export function answer(s, out) {
  if (s.provider === "anthropic") {
    return (out?.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
  }
  return String(out?.choices?.[0]?.message?.content || "").trim();
}
