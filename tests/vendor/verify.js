/* The files in js/vendor must be byte-for-byte the published packages listed in package.json. */
"use strict";
const fs = require("node:fs"), path = require("node:path");

const pairs = {
  "supabase.js": "@supabase/supabase-js/dist/umd/supabase.js",
  "leaflet.js": "leaflet/dist/leaflet.js",
  "leaflet.markercluster.js": "leaflet.markercluster/dist/leaflet.markercluster.js",
};
const vendor = path.join(__dirname, "../../js/vendor");
const listed = fs.readdirSync(vendor).filter((f) => f.endsWith(".js"));
let bad = 0;
for (const file of listed) {
  const from = pairs[file];
  const same = from && fs.readFileSync(path.join(vendor, file)).equals(fs.readFileSync(path.join(__dirname, "node_modules", from)));
  if (!same) bad++;
  console.log(`${same ? "ok  " : "FAIL"} js/vendor/${file}${from ? "" : " is not listed in tests/vendor"}`);
}
process.exit(bad ? 1 : 0);
