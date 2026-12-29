"use strict";
const { test, expect } = require("./fixtures");

for (const path of ["campaigns.html", "market.html", "map.html", "studio.html", "live.html", "info.html"]) {
  test(`shared footer and main landmark: ${path}`, async ({ page }) => {
    await page.goto(path);
    const foot = page.locator("footer.app-foot");
    await expect(foot).toHaveCount(1);
    await expect(foot.getByRole("link", { name: "Map", exact: true })).toHaveAttribute("href", "map.html");
    await expect(foot.getByRole("link", { name: "Privacy policy" })).toHaveAttribute("href", "info.html#privacy");
    await expect(page.locator("main#main")).toHaveCount(1);
  });
}
