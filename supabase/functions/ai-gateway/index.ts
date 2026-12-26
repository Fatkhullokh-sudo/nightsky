// Bring your own AI. Needs the secret AI_ENCRYPTION_KEY (32 random bytes, base64). Logic is in gateway.mjs.
import { createClient } from "npm:@supabase/supabase-js@2";
import { handle, masterKey } from "./gateway.mjs";

const origins = ["https://fatkhullokh-sudo.github.io", "http://localhost:8000"];

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin") || "";
  const cors = {
    "Access-Control-Allow-Origin": origins.includes(origin) ? origin : origins[0],
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
  const reply = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "method" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer /, "");
  const asUser = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: `Bearer ${token}` } } });
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: who } = await asUser.auth.getUser(token);

  let input;
  try {
    const raw = await req.text();
    if (raw.length > 40000) return reply({ error: "input" }, 413);
    input = JSON.parse(raw);
  } catch { return reply({ error: "input" }, 400); }

  const must = <T>({ data, error }: { data: T; error: unknown }) => { if (error) throw new Error("db"); return data; };
  const store = {
    list: async (owner: string) => must(await admin.from("ai_connections").select("*").eq("user_id", owner).order("created_at")) || [],
    insert: async (row: Record<string, unknown>) => must(await admin.from("ai_connections").insert(row).select().single()),
    update: async (id: string, change: Record<string, unknown>) => must(await admin.from("ai_connections").update(change).eq("id", id)),
    remove: async (id: string) => must(await admin.from("ai_connections").delete().eq("id", id)),
    setDefault: async (owner: string, connection: string) => must(await admin.rpc("ai_set_default", { owner, connection })),
    take: async (connection: string) => must(await admin.rpc("ai_take", { connection })),
    tokens: async (connection: string, input: number, output: number) => must(await admin.rpc("ai_tokens", { connection, input, output })),
    usage: async (ids: string[]) => {
      const rows = ids.length
        ? must(await admin.from("ai_connection_usage").select("*").in("connection_id", ids).eq("day", new Date().toISOString().slice(0, 10))) || []
        : [];
      return new Map(rows.map((r: { connection_id: string }) => [r.connection_id, r]));
    },
  };
  const accountData = async () => ({
    importedStats: (await asUser.from("ad_stats").select("source, day, campaign, impressions, clicks, spend, conversions")
      .order("day", { ascending: false }).limit(120)).data || [],
    orders: (await asUser.from("orders").select("status, cost, views, leads").limit(50)).data || [],
  });

  const result = await handle({
    userId: who.user?.id, key: await masterKey(Deno.env.get("AI_ENCRYPTION_KEY")), store, fetch, accountData,
  }, input);
  return reply(result.body, result.status);
});
