/* Text check only (no database): the combined files hold exactly the statements of 009 and 010. */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const read = (f) => fs.readFileSync(`${__dirname}/../supabase/${f}`, "utf8").replace(/\r/g, "");
const body = (f) => read(f).split("\nbegin;\n")[1].split(/commit;\n$/)[0];

test("deploy file applies 009 then 010", () => {
  const s = read("deploy/009_010_deploy.sql");
  const a = s.indexOf(body("009_ad_stats_identity_currency.sql")), b = s.indexOf(body("010_ad_stats_import_guard.sql"));
  assert.ok(a > 0 && b > a);
});

test("rollback file undoes 010 before 009", () => {
  const s = read("deploy/009_010_rollback.sql");
  const a = s.indexOf(body("010_rollback.sql")), b = s.indexOf(body("009_rollback.sql"));
  assert.ok(a > 0 && b > a);
});
