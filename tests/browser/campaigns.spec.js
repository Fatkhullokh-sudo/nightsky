// The campaigns table: search, filters and the existing actions.
const { test, expect } = require("./fixtures");
const AxeBuilder = require("@axe-core/playwright").default;

test("search, filter and clear the campaigns table", async ({ page }) => {
  await page.goto("campaigns.html");
  const box = page.locator("#campaigns");
  await expect(box.getByText("Coffee shop opening")).toBeVisible();
  await page.locator("#fSearch").fill("zzz");
  await expect(box.getByText("No campaigns match these filters.")).toBeVisible();
  await box.getByRole("button", { name: "Clear filters" }).click();
  await page.locator("#fStatus").selectOption("off");
  await expect(page.locator("#shown")).toHaveText("0 / 1");
  await page.locator("#fStatus").selectOption("on");
  await box.getByRole("button", { name: "Pause" }).click();
  await expect(page.locator("#shown")).toHaveText("0 / 1");
});

test("details open in a drawer that keeps focus and existing actions", async ({ page }) => {
  await page.goto("campaigns.html");
  const open = page.locator("#campaigns").getByRole("button", { name: "Details" });
  const drawer = page.getByRole("dialog", { name: "Coffee shop opening" });
  await open.click();
  await expect(drawer.getByRole("button", { name: "Close" })).toBeFocused();
  const meta = drawer.getByRole("checkbox", { name: "Meta Ads Running" });
  await meta.click();
  await expect(meta).not.toBeChecked();
  await expect(meta).toBeFocused();
  await drawer.getByRole("button", { name: "Pause" }).click();
  await expect(drawer.getByRole("button", { name: "Resume" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(open).toBeFocused();
});

test("delete from the drawer removes the campaign", async ({ page }) => {
  await page.goto("campaigns.html");
  page.on("dialog", (d) => d.accept());
  await page.locator("#campaigns").getByRole("button", { name: "Details" }).click();
  await page.locator("#details").getByRole("button", { name: "Delete" }).click();
  await expect(page.locator("#details")).toBeHidden();
  await expect(page.locator("#shown")).toHaveText("0 / 0");
});

for (const [lang, heading] of [["uz", "Natijalar"], ["ru", "Результаты"]]) {
  for (const scheme of ["light", "dark"]) {
    test(`drawer is translated, fits and passes axe: ${lang} ${scheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.addInitScript((l) => localStorage.setItem("ns-lang", l), lang);
      await page.goto("campaigns.html");
      await page.locator('#campaigns button[aria-haspopup="dialog"]').click();
      await expect(page.locator("#details h3").nth(1)).toHaveText(heading);
      expect(await page.locator("#details .body").evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
      const found = await new AxeBuilder({ page }).include("#details").analyze();
      expect(found.violations.map((v) => v.id)).toEqual([]);
    });
  }
}
