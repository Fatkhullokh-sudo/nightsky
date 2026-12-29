const test = require("node:test");
const assert = require("node:assert");
const Theme = require("../js/theme.js");

test("an unknown or missing choice means the device's setting", () => {
  for (const bad of [null, undefined, "", "blue", "toString"]) assert.equal(Theme.clean(bad), "system");
  assert.equal(Theme.clean("light"), "light");
});

test("system follows the device and a stored choice wins over it", () => {
  assert.equal(Theme.resolve("system", true), "dark");
  assert.equal(Theme.resolve("system", false), "light");
  assert.equal(Theme.resolve("light", true), "light");
  assert.equal(Theme.resolve("dark", false), "dark");
});
