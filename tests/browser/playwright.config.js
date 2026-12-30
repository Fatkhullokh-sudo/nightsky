"use strict";
const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: __dirname,
  forbidOnly: !!process.env.CI,
  retries: 0, /* a flaky test should be seen and fixed, not retried until it passes */
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: "http://localhost:4173/nightsky/", screenshot: "only-on-failure", serviceWorkers: "block" },
  webServer: { command: "node serve.js", url: "http://localhost:4173/nightsky/index.html", reuseExistingServer: !process.env.CI },
  projects: [
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
    /* layout, keyboard and shell tests set their own screen sizes, so they run once. */
    { name: "phone", testIgnore: /(layout|keyboard|shell)\.spec\.js/, use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
  ],
});
