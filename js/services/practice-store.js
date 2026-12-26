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
  const body = (c) => JSON.stringify({ ...c, updatedAt: undefined });
  /* Stamps the campaigns that differ from the stored ones. Older ones stay without a time. */
  function save(state) {
    const previous = load();
    const old = new Map(previous.campaigns.map((c) => [c.id, c]));
    const now = new Date().toISOString();
    state.campaigns = state.campaigns.map((c) => {
      const was = old.get(c.id);
      return !was || body(was) !== body(c) ? { ...c, updatedAt: now } : { ...c, updatedAt: was.updatedAt };
    });
    try { localStorage.setItem("ns-ads", JSON.stringify(state)); } catch (e) { /* storage blocked */ }
  }
  root.PracticeStore = { load, save };
})(this);
