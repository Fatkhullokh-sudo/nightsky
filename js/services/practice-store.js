/* The practice campaigns kept in this browser, shared by every page. */
(function (root) {
  "use strict";
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem("ns-ads"));
      if (s && Array.isArray(s.campaigns) && Array.isArray(s.connected) &&
        s.campaigns.every((c) => c.ads.every((a) => Ads.PLATFORMS[a.platform]))) return s;
    } catch (e) { /* nothing saved, or storage blocked */ }
    return Ads.sample();
  }
  function save(state) {
    try { localStorage.setItem("ns-ads", JSON.stringify(state)); } catch (e) { /* storage blocked */ }
  }
  root.PracticeStore = { load, save };
})(this);
