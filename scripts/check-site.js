/* The site has no build step: GitHub Pages serves the files as they are. This checks what a
   build would normally catch: missing local files, mixed cache versions, duplicate ids and
   server-only keys in public files. */
"use strict";
const fs = require("node:fs"), path = require("node:path");
const { execFileSync } = require("node:child_process");

const root = path.join(__dirname, "..");
const BASE = "/nightsky/"; /* the path GitHub Pages serves this repository from */
const tracked = execFileSync("git", ["ls-files"], { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean);
const known = new Set(tracked);
const published = tracked.filter((f) => /^([^/]+\.html|(js|css)\/.*\.(js|css))$/.test(f) && f !== "css/leaflet.css"); /* vendored, names unused images */
const problems = [];
const versions = new Map();

function local(from, ref) {
  if (/^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(ref) || ref === "" || ref.includes("${")) return;
  const [file, query = ""] = ref.split("#")[0].split("?");
  const target = file.startsWith(BASE) ? file.slice(BASE.length)
    : path.posix.normalize(path.posix.join(path.posix.dirname(from), file));
  if (file && !known.has(target || "index.html")) problems.push(`${from}: missing file ${ref}`);
  const v = /^v=(\w+)/.exec(query);
  if (v) versions.set(v[1], [...(versions.get(v[1]) || []), from]);
}

for (const file of published) {
  if (file.startsWith("js/vendor/")) continue;
  const text = fs.readFileSync(path.join(root, file), "utf8");
  if (file.endsWith(".html")) {
    const markup = text.replace(/<script\b([^>]*)>[\s\S]*?<\/script>/g, "<script$1></script>");
    for (const [, ref] of markup.matchAll(/\s(?:src|href)="([^"]*)"/g)) local(file, ref);
    const ids = [...markup.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))].forEach((id) => problems.push(`${file}: duplicate id "${id}"`));
    if (!/<html[^>]+lang="/.test(markup)) problems.push(`${file}: no page language`);
    if (!/<title>[^<]+<\/title>/.test(markup)) problems.push(`${file}: no title`);
    /* One theme and one set of tokens everywhere, loaded before the page's own styles. */
    for (const part of ["js/theme.js", "css/design-tokens.css", "css/components.css"])
      if (!markup.includes(`${part}?v=`)) problems.push(`${file}: does not load ${part}`);
  }
  if (file.endsWith(".css")) for (const [, ref] of text.matchAll(/url\(["']?([^"')]+)["']?\)/g)) local(file, ref);
  const serverKey = /sb_secret_[A-Za-z0-9_-]{10,}/.test(text) || (text.match(/eyJ[\w-]+\.eyJ[\w-]+\.[\w-]+/g) || [])
    .some((jwt) => Buffer.from(jwt.split(".")[1], "base64url").includes("service_role"));
  if (serverKey) problems.push(`${file}: contains a server-only Supabase key`);
}

if (versions.size > 1) problems.push(`mixed cache versions: ${[...versions].map(([v, f]) => `v=${v} in ${f[0]}`).join(", ")}`);
for (const page of ["index.html", "404.html"]) if (!known.has(page)) problems.push(`${page} is missing`);

problems.forEach((p) => console.error(p));
console.log(`${published.length} published files checked, ${problems.length} problems`);
process.exit(problems.length ? 1 : 0);
