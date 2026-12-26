import { createClient } from "npm:@supabase/supabase-js@2";

const API_ROOT = "https://promoteapi.telegram.org";
const MAX_ADS = 50;
const ALLOWED_ORIGINS = new Set([
  "https://fatkhullokh-sudo.github.io",
  "http://localhost:5500",
  "http://127.0.0.1:5500",
  "http://localhost:8080",
  "http://127.0.0.1:8080",
]);

function corsHeaders(origin: string | null) {
  const allowed = origin && ALLOWED_ORIGINS.has(origin) ? origin : "https://fatkhullokh-sudo.github.io";
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-supabase-api-version",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
const reply = (body: unknown, status = 200, origin: string | null = null) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

function base64(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach((b) => binary += String.fromCharCode(b));
  return btoa(binary);
}
function fromBase64(value: string) {
  return Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
}
async function encryptionKey() {
  const encoded = Deno.env.get("TELEGRAM_ADS_ENCRYPTION_KEY") || "";
  let raw: Uint8Array<ArrayBuffer>;
  try { raw = fromBase64(encoded); } catch { throw new Error("server_not_configured"); }
  if (raw.length !== 32) throw new Error("server_not_configured");
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}
async function encryptToken(token: string) {
  const key = await encryptionKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(token));
  return { token_ciphertext: base64(new Uint8Array(encrypted)), token_iv: base64(iv) };
}
async function decryptToken(ciphertext: string, ivText: string) {
  const key = await encryptionKey();
  const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(ivText) }, key, fromBase64(ciphertext));
  return new TextDecoder().decode(clear);
}

async function telegramCall(token: string, method: "getCurrentAccount" | "getAdsList", params: Record<string, unknown> = {}) {
  let response: Response;
  try {
    response = await fetch(`${API_ROOT}/${method}`, {
      method: "POST",
      headers: { "Authorization": `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new Error("telegram_unavailable");
  }
  let payload: any;
  try { payload = await response.json(); } catch { throw new Error("telegram_bad_response"); }
  // Telegram Ads API reports application errors in JSON, including when HTTP status is 200.
  if (!response.ok || payload?.ok !== true) {
    const code = String(payload?.error || "");
    if (code.startsWith("ACCESS_TOKEN_") || response.status === 401 || response.status === 403) {
      throw new Error("telegram_invalid_token");
    }
    if (code.startsWith("FLOOD_WAIT_") || response.status === 429) throw new Error("telegram_rate_limited");
    throw new Error("telegram_api_error");
  }
  return payload.result;
}
// A value Telegram did not send stays null; it must never be shown as 0.
const num = (value: unknown) => value === null || value === undefined || value === "" || !Number.isFinite(Number(value)) ? null : Number(value);

function accountView(account: any) {
  if (!account || typeof account !== "object" || !account.account_id) throw new Error("telegram_bad_response");
  return {
    account_id: String(account.account_id),
    title: String(account.title || "Telegram Ads account").slice(0, 120),
    currency: String(account.currency || "").slice(0, 8),
    spent_budget: num(account.spent_budget),
    remaining_budget: num(account.remaining_budget),
    ads_budget: num(account.ads_budget),
  };
}
function adsView(result: any) {
  const rows = Array.isArray(result?.ads) ? result.ads : Array.isArray(result) ? result : null;
  if (!rows) throw new Error("telegram_bad_response");
  const ads = rows.slice(0, MAX_ADS).map((ad: any) => ({
    ad_id: String(ad.ad_id ?? ""),
    title: String(ad.title || "(untitled ad)").slice(0, 160),
    status: String(ad.status || "unknown").slice(0, 40),
    placement: String(ad.placement || "").slice(0, 40),
    views: num(ad.views),
    clicks: num(ad.clicks),
    actions: num(ad.actions),
    spent_budget: num(ad.spent_budget),
    currency: String(ad.currency || "").slice(0, 8),
  }));
  return { ads, total_count: Math.max(num(result?.total_count) ?? ads.length, ads.length) };
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") {
    if (origin && !ALLOWED_ORIGINS.has(origin)) return new Response("origin_not_allowed", { status: 403 });
    return new Response("ok", { headers: corsHeaders(origin) });
  }
  if (req.method !== "POST") return reply({ error: "method_not_allowed" }, 405, origin);
  if (origin && !ALLOWED_ORIGINS.has(origin)) return reply({ error: "origin_not_allowed" }, 403, origin);

  const authorization = req.headers.get("Authorization") || "";
  const jwt = authorization.replace(/^Bearer\s+/i, "");
  if (!jwt || jwt === authorization) return reply({ error: "signin_required" }, 401, origin);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return reply({ error: "server_not_configured" }, 503, origin);
  }

  const authClient = createClient(supabaseUrl, anonKey, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${jwt}` } } });
  const { data: authData, error: authError } = await authClient.auth.getUser(jwt);
  if (authError || !authData.user) return reply({ error: "signin_required" }, 401, origin);
  const userId = authData.user.id;
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  let input: any;
  try {
    const raw = await req.text();
    if (raw.length > 12000) return reply({ error: "invalid_input" }, 413, origin);
    input = JSON.parse(raw);
  } catch {
    return reply({ error: "invalid_input" }, 400, origin);
  }
  const action = input?.action;
  if (!["connect", "sync", "disconnect"].includes(action)) return reply({ error: "invalid_input" }, 400, origin);

  try {
    if (action === "disconnect") {
      const { error } = await admin.from("telegram_ads_connections").delete().eq("user_id", userId);
      if (error) return reply({ error: "storage_error" }, 500, origin);
      return reply({ connected: false }, 200, origin);
    }

    if (action === "connect") {
      const token = typeof input.token === "string" ? input.token.trim() : "";
      if (token.length < 16 || token.length > 2048) return reply({ error: "invalid_token_format" }, 400, origin);
      // Verify credentials against Telegram before storing anything.
      const account = accountView(await telegramCall(token, "getCurrentAccount"));
      const encrypted = await encryptToken(token);
      const { error } = await admin.from("telegram_ads_connections").upsert({
        user_id: userId,
        ...encrypted,
        account_id: account.account_id,
        account_title: account.title,
        currency: account.currency,
        verified_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
      if (error) return reply({ error: "storage_error" }, 500, origin);
      return reply({ connected: true, account }, 200, origin);
    }

    const { data: saved, error: readError } = await admin.from("telegram_ads_connections")
      .select("token_ciphertext, token_iv").eq("user_id", userId).maybeSingle();
    if (readError) return reply({ error: "storage_error" }, 500, origin);
    if (!saved) return reply({ error: "not_connected", connected: false }, 404, origin);

    let token: string;
    try {
      token = await decryptToken(saved.token_ciphertext, saved.token_iv);
    } catch (error) {
      if (error instanceof Error && error.message === "server_not_configured") throw error;
      throw new Error("reconnect_required"); // the encryption secret changed or the row is damaged
    }
    // This function deliberately exposes only read methods; no caller-supplied method name is accepted.
    const [accountRaw, adsRaw] = await Promise.all([
      telegramCall(token, "getCurrentAccount"),
      telegramCall(token, "getAdsList", { limit: MAX_ADS }),
    ]);
    const account = accountView(accountRaw);
    const { ads, total_count } = adsView(adsRaw);
    await admin.from("telegram_ads_connections").update({
      account_id: account.account_id,
      account_title: account.title,
      currency: account.currency,
      verified_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }).eq("user_id", userId);
    return reply({ connected: true, account, ads, total_count, fetched_at: new Date().toISOString(), read_only: true }, 200, origin);
  } catch (error) {
    const code = error instanceof Error ? error.message : "telegram_api_error";
    const safe = new Set(["telegram_invalid_token", "telegram_unavailable", "telegram_bad_response", "telegram_api_error", "telegram_rate_limited", "reconnect_required", "server_not_configured"]);
    // 422, not 401: 401 is kept for the NightSky sign-in.
    const status = code === "telegram_invalid_token" ? 422 : code === "telegram_rate_limited" ? 429
      : code === "reconnect_required" ? 409 : code === "server_not_configured" ? 503 : 502;
    return reply({ error: safe.has(code) ? code : "telegram_api_error" }, status, origin);
  }
});
