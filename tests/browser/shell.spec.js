/* The application shell: one sidebar and top bar, in three shapes, on every app page. */
"use strict";
const { test, expect } = require("./fixtures.js");

const DESKTOP = { width: 1280, height: 800 }, TABLET = { width: 820, height: 1000 }, PHONE = { width: 390, height: 844 };
const APP = ["campaigns.html", "market.html", "map.html", "studio.html", "info.html#faq", "live.html#home"];
const PLAN = {
  Workspace: ["Overview", "Campaigns", "Analytics"],
  Advertising: ["Ad accounts (planned)", "Media map", "Placements", "Creative studio"],
  Operations: ["Media calendar (planned)", "Responsibilities (planned)", "Approvals (planned)"],
  Marketplace: ["Orders", "Requests", "Saved"],
  Intelligence: ["AI advisor", "Connect AI", "AI provider hub (planned)"],
  Communication: ["Chat", "Referrals"],
  Management: ["Settings", "Help", "Profile"],
};

test.use({ role: "advertiser", viewport: DESKTOP });
test.beforeEach(async ({ page }) => page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" }));

const side = (page) => page.locator("#side");
const width = (page) => side(page).evaluate((n) => Math.round(n.getBoundingClientRect().width));
const current = (page) => page.locator("#side [aria-current=page] .label");
const inMenu = (page) => page.evaluate(() => !!document.activeElement.closest("#side") || document.activeElement === document.body);

test("the groups and their order are the agreed ones", async ({ page }) => {
  await page.goto("campaigns.html");
  const found = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll("#side .side-group")].map((h) =>
    [h.textContent, [...h.nextElementSibling.children].map((li) => {
      const label = li.querySelector(".label"), planned = li.querySelector("em");
      return label && li.id !== "sideAi" ? label.textContent + (planned ? " (planned)" : "") : li.textContent;
    })])));
  expect(found).toEqual(PLAN);
  await expect(side(page).getByRole("link", { name: "Home", exact: true })).toHaveCount(0);
});

test("planned modules cannot be opened or focused", async ({ page }) => {
  await page.goto("campaigns.html");
  const planned = side(page).locator(".side-planned");
  await expect(planned).toHaveCount(5);
  for (const item of await planned.all()) {
    expect(await item.evaluate((n) => [n.tagName, n.tabIndex, !!n.closest("a, button")])).toEqual(["SPAN", -1, false]);
    await expect(item).toContainText("Planned");
  }
});

test("every page has the same top bar", async ({ page }) => {
  for (const path of APP) {
    await page.goto(path);
    await expect(page.locator("header.top"), path).toHaveCount(1);
    await expect(page.locator("header.top .brand"), path).toHaveAttribute("href", "index.html");
    await expect(page.locator("header.top #settingsBtn"), path).toBeVisible();
    await expect(page.locator(".side-brand"), path).toBeVisible();
  }
});

test("every entry opens its page and is the only one marked", async ({ page }) => {
  await page.goto("campaigns.html");
  const links = await side(page).locator("a.side-item").evaluateAll((all) => all.map((a) => [a.getAttribute("href"), a.querySelector(".label").textContent]));
  expect(links.length).toBe(14);
  for (const [href, label] of links) {
    await page.goto("go.html"); /* a fresh load, not only a change of the address's end */
    await page.goto(href);
    await expect(current(page), href).toHaveText([label]);
    await expect(page.locator("#side [aria-current=page]"), href).toBeInViewport();
  }
});

test("account screens change the mark without reloading", async ({ page }) => {
  await page.goto("live.html#home");
  for (const label of ["Orders", "Chat", "Analytics"]) {
    await side(page).getByRole("link", { name: label, exact: true }).click();
    await expect(current(page)).toHaveText([label]);
  }
});

test("on a desktop the menu is open, can be folded, and stays folded", async ({ page }) => {
  await page.goto("campaigns.html");
  expect(await width(page)).toBe(248);
  await page.getByRole("button", { name: "Collapse menu" }).click();
  expect(await width(page)).toBe(64);
  await page.goto("studio.html");
  expect(await width(page)).toBe(64);
  await page.getByRole("button", { name: "Expand menu" }).click();
  expect(await width(page)).toBe(248);
});

test.describe("tablet", () => {
  test.use({ viewport: TABLET });

  test("shows icons that keep their names and show them on pointer and keyboard", async ({ page }) => {
    await page.goto("campaigns.html");
    expect(await width(page)).toBe(64);
    const map = side(page).getByRole("link", { name: "Media map" });
    await map.hover();
    await expect(page.locator(".side-tip")).toHaveText("Media map");
    await page.mouse.move(600, 500);
    await expect(page.locator(".side-tip")).toBeHidden();
    await side(page).getByRole("link", { name: "Placements" }).focus();
    await expect(page.locator(".side-tip")).toHaveText("Placements");
    await page.keyboard.press("Escape");
    await expect(page.locator(".side-tip")).toBeHidden();
  });

  test("opens the full menu over the page and Escape gives the focus back", async ({ page }) => {
    await page.goto("campaigns.html");
    const expand = page.getByRole("button", { name: "Expand menu" });
    await expand.focus();
    await page.keyboard.press("Enter");
    expect(await width(page)).toBe(248);
    await expect(page.locator(".side-close")).toBeFocused();
    await expect(page.locator("#main")).toHaveAttribute("inert", "");
    await page.keyboard.press("Escape");
    expect(await width(page)).toBe(64);
    await expect(page.locator(".side-fold")).toBeFocused();
    await expect(page.locator("#main")).not.toHaveAttribute("inert", "");
  });
});

test.describe("phone", () => {
  test.use({ viewport: PHONE });

  test("keeps the menu in a drawer that Escape and the shade close", async ({ page }) => {
    await page.goto("campaigns.html");
    await expect(side(page)).toBeHidden();
    const toggle = page.getByRole("button", { name: "Menu", exact: true });
    await toggle.click();
    await expect(side(page)).toBeVisible();
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press("Tab");
      expect(await inMenu(page), "focus left the open menu").toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(side(page)).toBeHidden();
    await expect(toggle).toBeFocused();
    await toggle.click();
    await page.mouse.click(370, 400);
    await expect(side(page)).toBeHidden();
  });

  test("header buttons keep their names when only icons show", async ({ page }) => {
    await page.goto("live.html#home");
    for (const name of ["Menu", "Notifications", "Settings", "Log out"])
      await expect(page.locator("header.top").getByRole("button", { name })).toBeVisible();
  });
});

for (const [shape, viewport] of Object.entries({ desktop: DESKTOP, tablet: TABLET, phone: PHONE })) {
  test(`Settings and Connect AI work from the menu on a ${shape}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("campaigns.html");
    const openMenu = async () => { if (shape === "phone") await page.click(".side-toggle"); };
    await openMenu();
    await side(page).getByRole("button", { name: "Settings" }).click();
    await expect(page.locator("#settingsPanel")).toBeVisible();
    await expect(page.getByLabel("Language")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.locator("#settingsPanel")).toBeHidden();
    await openMenu();
    await side(page).getByRole("button", { name: "Connect AI" }).click();
    await expect(page.locator("dialog.myai")).toBeVisible();
  });
}

for (const [lang, group, planned] of [["uz", "Ish maydoni", "Rejada"], ["ru", "Рабочее пространство", "В планах"]]) {
  test(`the menu is translated: ${lang}`, async ({ page }) => {
    await page.addInitScript((l) => localStorage.setItem("ns-lang", l), lang);
    await page.goto("campaigns.html");
    await expect(side(page).locator(".side-group").first()).toHaveText(group);
    await expect(side(page).locator("em").first()).toHaveText(planned);
    const english = await side(page).evaluate((n) => [...n.querySelectorAll(".side-group, .label, em, .ai-connect")]
      .map((e) => e.textContent).filter((t) => /^[A-Za-z]+( [a-z]+)+$/.test(t) && /menu|calendar|accounts|studio|advisor|map|hub/i.test(t)));
    expect(english).toEqual([]);
  });
}

for (const [mode, colour] of [["light", "rgb(255, 255, 255)"], ["dark", "rgb(21, 30, 50)"]]) {
  test(`the whole frame is ${mode} in ${mode} mode`, async ({ page }) => {
    await page.addInitScript((m) => localStorage.setItem("ns-theme", m), mode);
    for (const path of APP) {
      await page.goto(path);
      for (const part of ["#side", "header.top", "body > footer"]) {
        const found = page.locator(part);
        if (await found.count()) await expect(found, `${part} on ${path}`).toHaveCSS("background-color", colour);
      }
    }
  });
}
