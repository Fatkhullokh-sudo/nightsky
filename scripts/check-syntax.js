/* Parses every JavaScript file, including inline <script> blocks, without running anything. */
"use strict";
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const { execFileSync } = require("node:child_process");

const root = path.join(__dirname, "..");
const files = execFileSync("git", ["ls-files", "*.js", "*.mjs", "*.html"], { cwd: root, encoding: "utf8" })
  .split("\n").filter((f) => f && !f.startsWith("js/vendor/"));
const failed = [];
let count = 0;

for (const file of files) {
  const full = path.join(root, file);
  if (file.endsWith(".html")) {
    const html = fs.readFileSync(full, "utf8");
    for (const [, attrs, code] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
      if (/\bsrc=|application\/(ld\+)?json/.test(attrs) || !code.trim()) continue;
      count++;
      try { new vm.Script(code, { filename: file }); } catch (e) { failed.push(`${file} (inline): ${e.message}`); }
    }
  } else {
    count++;
    try { execFileSync(process.execPath, ["--check", full], { stdio: "pipe" }); } catch (e) { failed.push(`${file}: ${e.stderr}`); }
  }
}

failed.forEach((f) => console.error(f));
console.log(`${count} scripts checked, ${failed.length} with syntax errors`);
process.exit(failed.length ? 1 : 0);
