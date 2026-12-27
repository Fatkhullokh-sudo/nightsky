/* REAL DATABASE tests for CSV import. Runs the real reports.js and import-save.js against PostgreSQL
   with row-level security. Only the Supabase web API is imitated (each call becomes one SQL statement).
   Needs a local PostgreSQL where you may create databases:  node supabase/tests/import_db.js
   009 is read from supabase/, or from the branch that holds it. It never connects to Supabase. */
"use strict";
const assert = require("node:assert");
const fs = require("node:fs"), path = require("node:path");
const { execFileSync, spawn } = require("node:child_process");
const root = path.join(__dirname, "../..");
const { parseCSV, mapRows } = require(path.join(root, "js/reports.js"));
const I = require(path.join(root, "js/services/import-save.js"));

const DB = "nightsky_import_test", U = "11111111-1111-1111-1111-111111111111";
const env = { ...process.env, PGDATABASE: DB, PGOPTIONS: "--client-min-messages=warning" };
const ARGS = ["-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=verbose"];
const sh = (cmd, args, input) => execFileSync(cmd, args, { env, input, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] });
const admin = (q) => sh("psql", ARGS, q).trim();
const run = (q) => new Promise((done) => {
  const p = spawn("psql", ARGS, { env });
  let out = "", err = "";
  p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (err += d));
  p.on("close", (code) => done({ code, out, err }));
  p.stdin.end(q);
});
const lit = (v) => `'${String(v).replace(/'/g, "''")}'`;
const id = (v) => `"${v.trim().replace(/"/g, "")}"`;
const asUser = `set role authenticated; set test.uid = ${lit(U)};\n`;
const fail = (r) => ({ data: null, error: { code: (r.err.match(/ERROR:\s+(\w{5}):/) || [])[1], message: (r.err.match(/ERROR:\s+\w{5}:\s+(.*)/) || [, r.err])[1] } });

function upsertSql(list, conflict) {
  const cols = Object.keys(list[0]), keys = conflict.split(",");
  return `insert into public.ad_stats (${cols.map(id)}) values ${list.map((r) => `(${cols.map((c) => lit(r[c]))})`)}
    on conflict (${keys.map(id)}) do update set ${cols.map((c) => `${id(c)} = excluded.${id(c)}`)};`;
}
/* beforeWrite lets a test hold two imports after both have read, to force the race. */
function client(beforeWrite) {
  return { from: () => {
    let cols, order = "id", range = [0, 999]; const where = [];
    const q = {
      select: (c) => ((cols = c), q), eq: (k, v) => (where.push(`${id(k)} = ${lit(v)}`), q), order: (k) => ((order = k), q),
      range: async (from, to) => {
        const r = await run(`${asUser}select coalesce(json_agg(t), '[]') from (select ${cols.split(",").map(id)} from public.ad_stats
          where ${where.join(" and ") || "true"} order by ${id(order)} offset ${from} limit ${Math.min(to - from + 1, 1000)}) t;`);
        return r.code ? fail(r) : { data: JSON.parse(r.out), error: null };
      },
      upsert: async (list, o) => {
        if (beforeWrite) await beforeWrite();
        const r = await run(asUser + upsertSql(list, o.onConflict));
        return r.code ? fail(r) : { error: null };
      },
    };
    return q;
  } };
}
const together = () => { let n = 0, open; const gate = new Promise((r) => (open = r)); return () => (++n === 2 && open(), gate); };

/* A file of update 009: from this folder, or from the branch that holds it. */
function of009(name) {
  const file = path.join(root, "supabase", name);
  if (fs.existsSync(file)) return fs.readFileSync(file, "utf8");
  for (const ref of ["origin/feat/frontend-v2", "feat/frontend-v2"]) {
    try { return sh("git", ["-C", root, "show", `${ref}:supabase/${name}`]); } catch (e) { /* try the next */ }
  }
  throw new Error(`${name} not found. Run: git fetch origin feat/frontend-v2:refs/remotes/origin/feat/frontend-v2`);
}
const sql009 = of009("009_ad_stats_identity_currency.sql");
const read = (f) => fs.readFileSync(path.join(root, "supabase", f), "utf8");

function fresh(level) {
  execFileSync("dropdb", ["--if-exists", "--force", DB]); execFileSync("createdb", [DB]);
  admin("do $$ begin create role anon; exception when duplicate_object then null; end $$; do $$ begin create role authenticated; exception when duplicate_object then null; end $$;");
  admin(read("tests/stub.sql").replace(/^create role.*$/m, ""));
  for (const f of ["schema.sql", "002_partner_approval.sql", "003_formats_chat_requests.sql", "004_profiles.sql", "005_platforms_bus.sql", "006_contacts_analytics.sql", "007_referrals.sql"]) admin(read(f));
  admin(`insert into auth.users(id) values ('${U}'); insert into public.profiles(id, role, name) values ('${U}', 'advertiser', 'Test');`);
  if (level !== "old") admin(sql009);
  if (level === "guard") admin(read("proposed/010_ad_stats_import_guard.sql"));
}

const HEAD = "Date,Campaign,Campaign ID,Currency,Cost\n";
const csv = (text) => { const r = mapRows(parseCSV(HEAD + text)); assert.ok(!r.error, r.error); return r.rows; };
const imp = (text, db = client()) => I.save(db, "Meta Ads", csv(text));
const stored = () => admin("select coalesce(string_agg(day || ' ' || campaign || ' ' || coalesce(to_jsonb(s)->>'campaign_id', '') || ' ' || coalesce(to_jsonb(s)->>'currency', '') || ' ' || spend, '; ' order by day, id), '') from public.ad_stats s");
const count = () => Number(admin("select count(*) from public.ad_stats"));

const tests = [];
const test = (level, name, fn) => tests.push({ level, name, fn });

for (const [label, text] of [["same day", "2026-12-01,Sale,11,,5\n2026-12-01,Sale,22,,7\n"], ["different days", "2026-12-01,Sale,11,,5\n2026-12-02,Sale,22,,7\n"]]) {
  test("old", `same name, different IDs, ${label}: refused`, async () => {
    assert.equal((await imp(text)).saved, false); assert.equal(count(), 0);
  });
  test("new", `same name, different IDs, ${label}: both kept`, async () => {
    assert.equal((await imp(text)).saved, true); assert.equal(count(), 2);
  });
}
test("old", "IDs in separate files are refused too", async () => {
  assert.equal((await imp("2026-12-01,Sale,11,,5\n")).saved, false);
  assert.equal((await imp("2026-12-02,Sale,22,,7\n")).saved, false); assert.equal(count(), 0);
});
for (const level of ["old", "new", "guard"]) {
  test(level, "reimport adds nothing and a correction replaces", async () => {
    await imp("2026-12-01,A,,,5\n"); await imp("2026-12-01,A,,,5\n"); assert.equal(count(), 1);
    assert.equal((await imp("2026-12-01,A,,,6\n")).saved, true); assert.match(stored(), / 6\.00$/);
  });
}
for (const level of ["new", "guard"]) {
  test(level, "reimport with IDs adds nothing", async () => {
    await imp("2026-12-01,Sale,11,USD,5\n2026-12-01,Sale,22,USD,7\n");
    assert.equal((await imp("2026-12-01,Sale,11,USD,5\n2026-12-01,Sale,22,USD,7\n")).saved, true); assert.equal(count(), 2);
  });
  test(level, "conflicting currency and unknown currency do not overwrite", async () => {
    await imp("2026-12-01,A,,UZS,70000\n"); const before = stored();
    for (const c of ["USD", ""]) assert.equal((await imp(`2026-12-01,A,,${c},5\n`)).saved, false);
    assert.equal(stored(), before);
  });
  test(level, "unknown currency may become known", async () => {
    await imp("2026-12-01,A,,,5\n"); assert.equal((await imp("2026-12-01,A,,USD,5\n")).saved, true); assert.match(stored(), /USD/);
  });
  test(level, "name stored with an ID, then only by name on another day: refused", async () => {
    await imp("2026-12-01,Sale,11,,5\n"); assert.equal((await imp("2026-12-02,Sale,,,5\n")).saved, false); assert.equal(count(), 1);
  });
  test(level, "name stored without an ID, then with one: refused", async () => {
    await imp("2026-12-01,Sale,,,5\n"); assert.equal((await imp("2026-12-02,Sale,11,,5\n")).saved, false); assert.equal(count(), 1);
  });
  test(level, "rows past the first 1,000 are checked", async () => {
    admin(`insert into public.ad_stats (user_id, source, day, campaign, currency) select '${U}', 'Meta Ads', '2026-11-01', 'C' || i, 'USD' from generate_series(1, 1500) i`);
    admin(`insert into public.ad_stats (user_id, source, day, campaign, campaign_id) values ('${U}', 'Meta Ads', '2026-11-02', 'Last', '9')`);
    assert.match((await imp("2026-11-01,C1400,,UZS,9\n")).message, /stored in USD/);
    assert.match((await imp("2026-11-03,Last,,,9\n")).message, /identified by campaign ID/);
    assert.equal(count(), 1501);
  });
}
test("old", "a non-US-dollar file is refused; USD and unknown are accepted", async () => {
  assert.equal((await imp("2026-12-01,A,,UZS,70000\n")).saved, false); assert.equal(count(), 0);
  assert.equal((await imp("2026-12-01,A,,USD,5\n")).saved, true); assert.equal((await imp("2026-12-02,A,,,5\n")).saved, true);
});

/* Concurrent imports: both read the empty table, then both write. */
const race = (a, b) => { const gate = together(); return Promise.all([imp(a, client(gate)), imp(b, client(gate))]); };
test("new", "RACE without the guard: the second currency overwrites the first (known gap)", async () => {
  const r = await race("2026-12-01,A,,USD,5\n", "2026-12-01,A,,UZS,70000\n");
  assert.deepEqual(r.map((x) => x.saved), [true, true]); assert.equal(count(), 1);
});
for (let n = 1; n <= 5; n++) {
  test("guard", `RACE ${n}: two currencies, exactly one import wins`, async () => {
    const r = await race("2026-12-01,A,,USD,5\n", "2026-12-01,A,,UZS,70000\n");
    assert.equal(r.filter((x) => x.saved).length, 1, JSON.stringify(r));
    assert.match(stored(), r[0].saved ? /USD 5\.00/ : /UZS 70000\.00/);
  });
  test("guard", `RACE ${n}: by ID and by name, exactly one import wins`, async () => {
    const r = await race("2026-12-01,Sale,11,,5\n", "2026-12-02,Sale,,,7\n");
    assert.equal(r.filter((x) => x.saved).length, 1, JSON.stringify(r)); assert.equal(count(), 1);
  });
}
test("guard", "RACE: overlapping transactions; the second waits, then is refused, whole file rolled back", async () => {
  const row = (currency, campaign = "A") => ({ source: "Meta Ads", day: "2026-12-01", campaign, currency, spend: 1 });
  const conflict = "user_id,source,day,campaign_key";
  const first = run(`${asUser}begin; ${upsertSql([row("USD")], conflict)} select pg_sleep(1.5); commit;`);
  await new Promise((r) => setTimeout(r, 600));
  const start = Date.now();
  const second = await run(asUser + upsertSql([row("UZS", "B"), row("UZS")], conflict));
  assert.equal((await first).code, 0);
  assert.ok(Date.now() - start > 500, "the second write did not wait");
  assert.match(second.err, /already stored in USD/); assert.equal(count(), 1);
});
test("guard", "009 can be undone after 010 is undone", async () => {
  await imp("2026-12-01,A,,,5\n");
  admin(read("proposed/010_rollback.sql"));
  admin(of009("009_rollback.sql"));
  assert.equal(count(), 1); assert.equal((await imp("2026-12-01,A,,,6\n")).saved, true);
});

(async () => {
  let failed = 0;
  for (const t of tests) {
    try { fresh(t.level); await t.fn(); console.log(`ok   [${t.level}] ${t.name}`); }
    catch (e) { failed++; console.log(`FAIL [${t.level}] ${t.name}\n     ${e.message.split("\n").slice(0, 4).join("\n     ")}`); }
  }
  execFileSync("dropdb", ["--if-exists", "--force", DB]);
  console.log(`\n${tests.length - failed} passed, ${failed} failed (real PostgreSQL; web API imitated)`);
  process.exit(failed ? 1 : 0);
})();
