/* The theme for every page: light, dark or the device's setting. Loaded in <head>, before the
   first paint, so a saved choice never flashes. Browser and Node. */
(function (root) {
  "use strict";
  const KEY = "ns-theme";
  const MODES = ["system", "light", "dark"];
  const clean = (mode) => (MODES.includes(mode) ? mode : "system");
  const resolve = (mode, prefersDark) => (clean(mode) === "system" ? (prefersDark ? "dark" : "light") : mode);

  if (typeof module !== "undefined") { module.exports = { clean, resolve }; return; }

  const read = (k) => { try { return root.localStorage.getItem(k); } catch (e) { return null; } };
  const media = root.matchMedia("(prefers-color-scheme: dark)");
  const listeners = [];
  let mode = clean(read(KEY)); /* also kept here, for browsers that block storage */

  function apply() {
    document.documentElement.dataset.theme = resolve(mode, media.matches);
    listeners.forEach((f) => f(mode));
  }
  function reload() { mode = clean(read(KEY)); apply(); }

  media.addEventListener("change", apply);
  /* Another tab changed the choice. */
  root.addEventListener("storage", (e) => { if (e.key === KEY || e.key === null) reload(); });
  /* A page restored by Back or Forward may be out of date. */
  root.addEventListener("pageshow", (e) => { if (e.persisted) reload(); });
  apply();

  root.Theme = {
    mode: () => mode,
    set(next) {
      mode = clean(next);
      try { root.localStorage.setItem(KEY, mode); } catch (e) { /* storage blocked */ }
      apply();
    },
    onChange: (f) => listeners.push(f),
  };

  /* Russian needs the Cyrillic file for the first paint; the page itself preloads the Latin one. */
  if (read("ns-lang") === "ru") {
    const link = document.createElement("link");
    Object.assign(link, { rel: "preload", as: "font", type: "font/woff2", crossOrigin: "anonymous" });
    link.href = new URL("../css/fonts/inter-cyrillic-wght-normal.woff2", document.currentScript.src).href;
    document.head.appendChild(link);
  }
})(typeof window !== "undefined" ? window : globalThis);
