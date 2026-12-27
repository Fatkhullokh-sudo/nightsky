/* Campaigns across several ad platforms. Every platform here is simulated: the rates are made up
   for practice. A real connection would replace runDay() for that platform. Browser and Node. */
(function (root) {
  "use strict";
  const split = typeof module !== "undefined" ? require("./core.js").allocate : root.NightSky.allocate;

  /* cpm: USD per 1,000 views, ctr: clicks per view, cvr: conversions per click */
  const PLATFORMS = {
    google: { name: "Google Ads", cpm: 2.4, ctr: 0.032, cvr: 0.040 },
    meta: { name: "Meta Ads", cpm: 1.6, ctr: 0.012, cvr: 0.030 },
    telegram: { name: "Telegram Ads", cpm: 1.2, ctr: 0.008, cvr: 0.025 },
    yandex: { name: "Yandex Direct", cpm: 1.9, ctr: 0.021, cvr: 0.033 },
    nightsky: { name: "NightSky placements", cpm: 1.0, ctr: 0.004, cvr: 0.020 },
  };

  /* The same input always gives the same number between 0.75 and 1.25. */
  function wobble(seed) {
    let h = 2166136261;
    for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    h ^= h >>> 15;
    h = Math.imul(h, 2246822507);
    h ^= h >>> 13;
    return 0.75 + ((h >>> 0) % 1000) / 2000;
  }

  /* Returns null when the input cannot make a campaign. */
  function create(id, name, budget, platforms) {
    const ids = [...new Set(platforms)].filter((p) => Object.hasOwn(PLATFORMS, p));
    const daily = Math.floor(budget);
    if (!String(name).trim() || !ids.length || !(daily >= ids.length) || daily > 100000) return null;
    const parts = split(daily, Object.fromEntries(ids.map((p) => [p, 1])));
    return { id, name: String(name).trim().slice(0, 60), ads: ids.map((p) => ({ platform: p, budget: parts[p], on: true, days: [] })) };
  }

  /* One day of results for every running ad. `day` is the day number on the practice calendar. */
  function runDay(campaigns, day) {
    return campaigns.map((c) => ({
      ...c,
      ads: c.ads.map((a) => {
        if (!a.on || !a.budget) return a;
        const p = PLATFORMS[a.platform], seed = `${c.id}:${a.platform}:${day}`;
        const spend = Math.round(a.budget * Math.min(1, wobble(seed + "s") + 0.1) * 100) / 100;
        const views = Math.round((spend / p.cpm) * 1000 * wobble(seed + "v"));
        const clicks = Math.round(views * p.ctr * wobble(seed + "c"));
        const conversions = Math.round(clicks * p.cvr * wobble(seed + "k"));
        return { ...a, days: a.days.concat({ day, spend, views, clicks, conversions }) };
      }),
    }));
  }

  /* Sums rows and works out the rates. A rate with nothing to divide by is null. */
  function totals(rows) {
    const t = { spend: 0, views: 0, clicks: 0, conversions: 0 };
    rows.forEach((r) => Object.keys(t).forEach((k) => (t[k] += r[k])));
    t.spend = Math.round(t.spend * 100) / 100;
    t.ctr = t.views ? (t.clicks / t.views) * 100 : null;
    t.cpc = t.clicks ? t.spend / t.clicks : null;
    t.cpa = t.conversions ? t.spend / t.conversions : null;
    return t;
  }

  /* A simple rule, not AI: move a fifth of the daily budget from the platform that pays the most
     per conversion to the one that pays the least, inside one campaign. */
  function suggest(campaigns) {
    for (const c of campaigns) {
      const scored = c.ads.filter((a) => a.on).map((a) => ({ a, t: totals(a.days) }))
        .filter((x) => x.t.conversions >= 5).sort((x, y) => x.t.cpa - y.t.cpa);
      if (scored.length < 2) continue;
      const best = scored[0], worst = scored[scored.length - 1];
      const amount = Math.floor(worst.a.budget / 5);
      if (amount < 1 || worst.t.cpa < best.t.cpa * 1.2) continue;
      return { campaign: c.id, name: c.name, from: worst.a.platform, to: best.a.platform, amount, fromCpa: worst.t.cpa, toCpa: best.t.cpa };
    }
    return null;
  }

  function apply(campaigns, s) {
    const change = { [s.from]: -s.amount, [s.to]: s.amount };
    return campaigns.map((c) => (c.id !== s.campaign ? c
      : { ...c, ads: c.ads.map((a) => ({ ...a, budget: a.budget + (change[a.platform] || 0) })) }));
  }

  /* What a first visit shows: one campaign with a week of practice results. */
  function sample() {
    let campaigns = [create(1, "Coffee shop opening", 60, ["google", "meta", "telegram", "yandex"])];
    for (let d = 1; d <= 7; d++) campaigns = runDay(campaigns, d);
    return { connected: ["google", "meta", "telegram", "yandex"], campaigns, day: 7, next: 2 };
  }

  const api = { PLATFORMS, create, runDay, totals, suggest, apply, sample };
  if (typeof module !== "undefined") module.exports = api;
  else root.Ads = api;
})(this);
