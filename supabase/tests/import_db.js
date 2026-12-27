/* REAL DATABASE tests for CSV import. Runs the real reports.js and import-save.js against PostgreSQL
   with row-level security. Only the Supabase web API is imitated (each call becomes one SQL statement).
   Needs a local PostgreSQL where you may create databases:  node supabase/tests/import_db.js
   It never connects to Supabase. */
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
const userSql = (uid) => `set role authenticated; set statement_timeout = '8s'; set test.uid = ${lit(uid)};\n`;
const asUser = userSql(U);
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

const read = (f) => fs.readFileSync(path.join(root, "supabase", f), "utf8");

function fresh(level) {
  execFileSync("dropdb", ["--if-exists", "--force", DB]); execFileSync("createdb", [DB]);
  admin("do $$ begin create role anon; exception when duplicate_object then null; end $$; do $$ begin create role authenticated; exception when duplicate_object then null; end $$;");
  admin(read("tests/stub.sql").replace(/^create role.*$/m, ""));
  for (const f of ["schema.sql", "002_partner_approval.sql", "003_formats_chat_requests.sql", "004_profiles.sql", "005_platforms_bus.sql", "006_contacts_analytics.sql", "007_referrals.sql"]) admin(read(f));
  admin(`insert into auth.users(id) values ('${U}'); insert into public.profiles(id, role, name) values ('${U}', 'advertiser', 'Test');`);
  if (level === "new") admin(read("009_ad_stats_identity_currency.sql"));
  if (level === "guard") admin(read("deploy/009_010_deploy.sql"));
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
const KEY = "user_id,source,day,campaign_key";
const dbRow = (extra) => ({ source: "Meta Ads", day: "2026-12-01", campaign: "A", spend: 1, ...extra });
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const objects = () => admin(`select concat_ws(' ', (select count(*) from information_schema.columns where table_name = 'ad_stats' and column_name in ('campaign_id','currency','campaign_key')),
  (select count(*) from pg_trigger where tgname = 'ad_stats_guard'), (select string_agg(conname, ',') from pg_constraint where conrelid = 'public.ad_stats'::regclass and contype = 'u'))`);
const BEFORE = "0 0 ad_stats_user_id_source_day_campaign_key", AFTER = "3 1 ad_stats_identity_key";

for (let n = 1; n <= 5; n++) {
  test("guard", `RACE ${n}: same currency, both succeed, one row, the later amount stays`, async () => {
    const r = await race("2026-12-01,A,,USD,5\n", "2026-12-01,A,,USD,6\n");
    assert.deepEqual(r.map((x) => x.saved), [true, true], JSON.stringify(r)); assert.equal(count(), 1); assert.match(stored(), /USD [56]\.00/);
  });
  test("guard", `RACE ${n}: identical names, different IDs, both kept`, async () => {
    const r = await race("2026-12-01,Sale,11,USD,5\n", "2026-12-01,Sale,22,UZS,7\n");
    assert.deepEqual(r.map((x) => x.saved), [true, true], JSON.stringify(r)); assert.equal(count(), 2);
  });
}
test("guard", "without IDs: same name on two days at once, both kept", async () => {
  const r = await race("2026-12-01,A,,,5\n", "2026-12-02,A,,,7\n");
  assert.deepEqual(r.map((x) => x.saved), [true, true]); assert.equal(count(), 2);
});
test("guard", "rename with the same ID: same day updates it, another day keeps the ID", async () => {
  await imp("2026-12-01,Old,11,USD,5\n");
  assert.equal((await imp("2026-12-01,New,11,USD,5\n")).saved, true); assert.equal(count(), 1); assert.match(stored(), /New 11/);
  assert.equal((await imp("2026-12-02,Newer,11,USD,5\n")).saved, true);
  assert.equal(admin("select count(distinct campaign_id) || ' ' || count(*) from public.ad_stats"), "1 2");
});
test("guard", "rename onto a name stored without an ID is refused, also by the database alone", async () => {
  await imp("2026-12-01,Plain,,,5\n"); await imp("2026-12-01,Old,11,,5\n"); const before = stored();
  assert.equal((await imp("2026-12-01,Plain,11,,5\n")).saved, false);
  const direct = await run(asUser + "update public.ad_stats set campaign = 'Plain' where campaign_id = '11';");
  assert.match(direct.err, /both with and without/); assert.equal(stored(), before);
});
test("guard", "rename without an ID starts a separate campaign (known limit)", async () => {
  await imp("2026-12-01,Old,,,5\n"); await imp("2026-12-01,New,,,5\n"); assert.equal(count(), 2);
});
test("guard", "FAILURE: one refused row means the whole file is not saved", async () => {
  await imp("2026-12-01,B,,USD,5\n"); const before = stored();
  const r = await run(asUser + upsertSql([dbRow({ currency: "USD" }), dbRow({ campaign: "B", currency: "UZS" })], KEY));
  assert.match(r.err, /already stored in USD/); assert.equal(stored(), before);
});
test("guard", "FAILURE: if the first import rolls back, the waiting one saves", async () => {
  const first = run(`${asUser}begin; ${upsertSql([dbRow({ currency: "USD" })], KEY)} select pg_sleep(1.2); rollback;`);
  await pause(400);
  const second = await run(asUser + upsertSql([dbRow({ currency: "UZS" })], KEY));
  await first; assert.equal(second.code, 0, second.err); assert.match(stored(), /UZS/); assert.equal(count(), 1);
});
test("guard", "PERMISSIONS: another user is independent and cannot touch my rows", async () => {
  const V = "22222222-2222-2222-2222-222222222222";
  admin(`insert into auth.users(id) values ('${V}'); insert into public.profiles(id, role, name) values ('${V}', 'advertiser', 'Other');`);
  await imp("2026-12-01,A,,USD,5\n");
  assert.equal((await run(userSql(V) + upsertSql([dbRow({ currency: "UZS" })], KEY))).code, 0);
  assert.equal((await run(userSql(V) + "select count(*) from public.ad_stats;")).out.trim(), "1");
  assert.match((await run(userSql(V) + upsertSql([dbRow({ user_id: U, currency: "USD", spend: 99 })], KEY))).err, /row-level security/);
  assert.match(admin(`select currency || ' ' || spend from public.ad_stats where user_id = '${U}'`), /^USD 5\.00$/);
});
test("guard", "PERMISSIONS: signed-in users cannot switch the guard off; visitors cannot write", async () => {
  for (const q of ["alter table public.ad_stats disable trigger ad_stats_guard", "drop trigger ad_stats_guard on public.ad_stats", "set session_replication_role = replica"]) {
    assert.match((await run(asUser + q + ";")).err, /must be owner|permission denied/, q);
  }
  assert.equal(admin("select has_function_privilege('authenticated', 'public.guard_ad_stats()', 'execute')"), "f");
  assert.match((await run("set role anon;\n" + upsertSql([dbRow()], KEY))).err, /permission denied/);
});
test("guard", "SIZE: 5,000-row imports and reimports finish inside the 8 second limit", async () => {
  const rows = (source, campaign, campaignId) => Array.from({ length: 5000 }, (_, i) => ({ source, day: new Date(Date.UTC(2000, 0, 1 + i)).toISOString().slice(0, 10), campaign, campaign_id: campaignId, currency: "USD", spend: 1 }));
  for (const list of [rows("Other", "Plain", ""), rows("Meta Ads", "Solo", "7")]) {
    for (let n = 0; n < 2; n++) { const r = await run(asUser + upsertSql(list, KEY)); assert.equal(r.code, 0, r.err.slice(0, 200)); }
  }
  assert.equal(count(), 10000);
});
test("old", "DEPLOY: atomic; an error in the middle changes nothing", async () => {
  const broken = read("deploy/009_010_deploy.sql").replace("create trigger ad_stats_guard", "select 1/0;\ncreate trigger ad_stats_guard");
  assert.equal(objects(), BEFORE); assert.notEqual((await run(broken)).code, 0); assert.equal(objects(), BEFORE);
  admin(read("deploy/009_010_deploy.sql")); assert.equal(objects(), AFTER);
  assert.match((await run(read("deploy/009_010_deploy.sql"))).err, /not in the expected state/); assert.equal(objects(), AFTER);
});
test("old", "DEPLOY: gives up, changing nothing, while an import is still running", async () => {
  const busy = run(`${asUser}begin; insert into public.ad_stats (source, day, campaign) values ('Other', '2026-12-01', 'A'); select pg_sleep(7); commit;`);
  await pause(500);
  assert.match((await run(read("deploy/009_010_deploy.sql"))).err, /lock timeout/); assert.equal(objects(), BEFORE);
  await busy;
});
test("old", "DEPLOY: an import that read the old schema and writes after the update saves nothing", async () => {
  const r = await imp("2026-12-01,A,,USD,5\n", client(async () => admin(read("deploy/009_010_deploy.sql"))));
  assert.equal(r.saved, false); assert.match(r.message, /ON CONFLICT/); assert.equal(count(), 0);
  assert.equal((await imp("2026-12-01,A,,USD,5\n")).saved, true);
});
test("guard", "ROLLBACK: 010 then 009, and old-schema imports work again", async () => {
  await imp("2026-12-01,A,,,5\n");
  admin(read("deploy/009_010_rollback.sql")); assert.equal(objects(), BEFORE);
  assert.equal(count(), 1); assert.equal((await imp("2026-12-01,A,,,6\n")).saved, true);
  admin(read("deploy/009_010_deploy.sql")); assert.equal(objects(), AFTER);
});
test("guard", "ROLLBACK: refused with stored currencies, and the guard stays", async () => {
  await imp("2026-12-01,A,,UZS,5\n");
  assert.match((await run(read("deploy/009_010_rollback.sql"))).err, /would lose them/); assert.equal(objects(), AFTER); assert.equal(count(), 1);
});
test("guard", "ROLLBACK: 009 alone refuses while the guard is there", async () => {
  assert.match((await run(read("009_rollback.sql"))).err, /Undo 010 first/); assert.equal(objects(), AFTER);
  assert.equal((await imp("2026-12-01,A,,,5\n")).saved, true);
});
test("guard", "ROLLBACK: 010 alone can be removed and added again", async () => {
  await imp("2026-12-01,A,,UZS,5\n");
  admin(read("010_rollback.sql")); assert.equal(objects(), "3 0 ad_stats_identity_key");
  admin(read("010_ad_stats_import_guard.sql")); assert.equal(objects(), AFTER);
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
