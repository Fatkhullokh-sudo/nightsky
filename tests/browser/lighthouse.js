/* Lighthouse baseline for the public pages: three runs each, median reported.
   It measures and prints; it does not pass or fail a score. Every outside address is
   unreachable, so no real service is contacted (web fonts and map images do not load). */
"use strict";
const fs = require("node:fs"), path = require("node:path");
const { spawn, execFileSync } = require("node:child_process");
const { chromium } = require("@playwright/test");

const PAGES = ["index", "campaigns", "market", "map", "studio", "live"];
const RUNS = Number(process.env.RUNS) || 3;
const PORT = 4174;
const out = path.join(__dirname, "lighthouse-report");
const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const server = spawn(process.execPath, [path.join(__dirname, "serve.js")], { env: { ...process.env, PORT }, stdio: "ignore" });
  const rows = [];
  try {
    await new Promise((r) => setTimeout(r, 800));
    for (const form of ["phone", "desktop"]) {
      for (const page of PAGES) {
        const results = [];
        for (let i = 0; i < RUNS; i++) {
          const file = path.join(out, `${page}-${form}-${i + 1}.json`);
          execFileSync(process.execPath, [path.join(__dirname, "node_modules/lighthouse/cli/index.js"),
            `http://localhost:${PORT}/nightsky/${page}.html`, "--quiet", "--output=json", `--output-path=${file}`,
            ...(form === "desktop" ? ["--preset=desktop"] : []),
            "--chrome-flags=--headless=new --no-sandbox --host-resolver-rules=\"MAP * ~NOTFOUND, EXCLUDE localhost\""],
          { env: { ...process.env, CHROME_PATH: chromium.executablePath() }, stdio: "pipe", timeout: 180000 });
          const report = JSON.parse(fs.readFileSync(file, "utf8"));
          if (report.runtimeError) throw new Error(`${page} ${form}: ${report.runtimeError.message}`);
          results.push(report);
        }
        const score = (id) => median(results.map((r) => Math.round(r.categories[id].score * 100)));
        const value = (id) => median(results.map((r) => r.audits[id].numericValue));
        rows.push(`| ${page} | ${form} | ${score("performance")} | ${score("accessibility")} | ${score("best-practices")} | ${score("seo")} | ${(value("largest-contentful-paint") / 1000).toFixed(1)} s | ${value("cumulative-layout-shift").toFixed(2)} | ${Math.round(value("total-blocking-time"))} ms |`);
      }
    }
  } finally {
    server.kill();
  }
  const table = ["| Page | Screen | Performance | Accessibility | Best practices | SEO | LCP | CLS | Blocking time |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- |", ...rows].join("\n");
  console.log(table);
  fs.writeFileSync(path.join(out, "summary.md"), table + "\n");
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Lighthouse baseline (median of ${RUNS})\n\n${table}\n`);
})().catch((e) => { console.error(e.message); process.exit(1); });
