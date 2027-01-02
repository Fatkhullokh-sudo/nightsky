/* No browser test may reach a real service. Supabase is replaced by a stand-in with invented
   records, every other outside address is blocked, and a test fails if a page calls Supabase
   in any way not answered here. */
"use strict";
const base = require("@playwright/test");

function standIn(role) {
  const uid = "00000000-0000-0000-0000-000000000001";
  const listing = { id: 1, partner_id: "p2", name: "Test screen", channel: "Billboard", platform: "", format: "6x3 screen", unit: "week", price: 120, time_slot: "All day", audience: 5000 };
  const data = role ? {
    profiles: [{ id: uid, name: "Test user", role, approved: true, city: "Tashkent", bio: "", link: "" }],
    listings: [listing],
    orders: [{ id: 1, advertiser_id: uid, listing_id: 1, qty: 1, cost: 120, status: "in_review", text_uz: "Salom", text_ru: "", link: "", note: "", views: 0, leads: 0, listings: listing, order_events: [] }],
    ad_stats: [{ day: new Date().toISOString().slice(0, 10), source: "Google Ads", campaign: "Test", impressions: 100, clicks: 5, spend: 2, conversions: 1 }],
  } : {};
  const session = role ? { user: { id: uid, email: "test@example.com" }, access_token: "test" } : null;
  const query = (table) => {
    let one = false, from = 0, to = Infinity;
    const q = new Proxy({}, { get(_, key) {
      if (key === "then") {
        /* A test may bring its own imported rows. Like the real service, answer at most 1,000. */
        let rows = (table === "ad_stats" && window.testStats) || (table === "orders" && window.testOrders) || data[table] || [];
        rows = rows.slice(from, Math.min(to + 1, from + 1000));
        return (ok, no) => Promise.resolve({ data: one ? rows[0] || null : rows, error: null, count: rows.length }).then(ok, no);
      }
      return (...args) => { if (key === "range") [from, to] = args; if (key === "upsert") (window.testUpserts ||= []).push(args[0]); if (key === "single" || key === "maybeSingle") one = true; return q; };
    } });
    return q;
  };
  window.supabase = { createClient: () => ({
    from: query,
    rpc: async () => ({ data: [], error: null }),
    functions: { invoke: async () => ({ data: null, error: { message: "not configured" } }) },
    auth: {
      getSession: async () => ({ data: { session } }),
      getUser: async () => ({ data: { user: session && session.user } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signOut: async () => ({ error: null }),
      signInWithPassword: async () => ({ data: {}, error: new Error("Invalid login credentials") }),
      signUp: async () => ({ data: {}, error: null }),
    },
  }) };
}

const test = base.test.extend({
  role: [null, { option: true }],
  problems: [async ({ context, page, role }, use) => {
    const problems = [], reached = [];
    await context.route((url) => url.hostname !== "localhost", (route) => {
      if (/supabase\.(co|in)$/.test(new URL(route.request().url()).hostname)) reached.push(route.request().url());
      return route.abort("blockedbyclient");
    });
    /* go.html calls the database without the library. Answer "no such link" here. */
    await context.route("**/rest/v1/rpc/ref_open", (route) => route.fulfill({ contentType: "application/json", body: "null" }));
    await context.route("**/js/vendor/supabase.js*", (route) =>
      route.fulfill({ contentType: "text/javascript", body: `(${standIn})(${JSON.stringify(role)})` }));
    page.on("pageerror", (e) => problems.push(`script error: ${e.message}`));
    page.on("console", (m) => { if (m.type() === "error" && !/ERR_BLOCKED_BY_CLIENT/.test(m.text())) problems.push(`console: ${m.text()}`); });
    page.on("response", (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
    await use(problems);
    base.expect(reached, "a test tried to reach the real Supabase").toEqual([]);
  }, { auto: true }],
});

const PUBLIC = ["index.html", "campaigns.html", "market.html", "map.html", "studio.html", "info.html", "info.html#privacy", "go.html", "live.html", "live.html#signup"];
const VIEWS = ["home", "orders", "chat", "requests", "statistics", "profile", "advisor"].map((v) => `live.html#${v}`);

module.exports = { test, expect: base.expect, PUBLIC, VIEWS };
