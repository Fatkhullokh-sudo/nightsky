/* Turns practice campaigns or imported rows into what the Overview shows. No page code here.
   Both kinds become rows of { day, campaign, channel, spend, impressions, clicks, conversions }.
   For practice rows `day` is the practice day number; for imported rows it is a date. */
(function (root) {
  "use strict";
  const KEYS = ["spend", "impressions", "clicks", "conversions"];

  function practiceRows(state, platforms) {
    return state.campaigns.flatMap((c) => c.ads.flatMap((a) => a.days.map((d) => ({
      day: d.day, campaignId: c.id, campaign: c.name, channel: platforms[a.platform].name, currency: "USD",
      spend: d.spend, impressions: d.views, clicks: d.clicks, conversions: d.conversions,
    }))));
  }

  /* One imported campaign is its source plus its own ID, or its name when the file had no ID. */
  function importedRows(list) {
    return list.map((r) => ({
      day: r.day, campaign: r.campaign || "(no campaign name)", channel: r.source, externalId: r.campaign_id || "",
      campaignKey: JSON.stringify([r.source, r.campaign_id ? "id" : "name", r.campaign_id || r.campaign || ""]),
      currency: r.currency || "",
      spend: Number(r.spend) || 0, impressions: Number(r.impressions) || 0,
      clicks: Number(r.clicks) || 0, conversions: Number(r.conversions) || 0,
    }));
  }

  /* Amounts may be added only when they share this. An unknown currency is shared by one campaign only. */
  const moneyKey = (r) => r.currency || `?${r.campaignKey || ""}`;

  /* Known currencies with their own totals, and how many campaigns have no known currency. */
  function moneyParts(rows) {
    const known = group(rows.filter((r) => r.currency), "currency")
      .map(([currency, l]) => ({ currency, spend: Math.round(l.reduce((s, r) => s + r.spend, 0) * 100) / 100 }))
      .sort((a, b) => a.currency.localeCompare(b.currency));
    return { known, unknown: new Set(rows.filter((r) => !r.currency).map(moneyKey)).size };
  }

  /* The days of the chosen period, oldest first. `length` 0 means everything.
     `end` is the last day: a practice day number, or a date string. */
  function period(rows, end, length) {
    if (typeof end === "number") {
      const first = length ? Math.max(1, end - length + 1) : 1;
      return Array.from({ length: Math.max(0, end - first + 1) }, (_, i) => first + i);
    }
    const last = Date.parse(`${end}T00:00:00Z`);
    const dates = rows.map((r) => Date.parse(`${r.day}T00:00:00Z`));
    const first = length ? last - (length - 1) * 864e5 : Math.min(last, ...dates);
    const days = [];
    for (let t = first; t <= last; t += 864e5) days.push(new Date(t).toISOString().slice(0, 10));
    return days;
  }

  /* Sums and rates. A rate with nothing to divide by is null, never zero.
     Money is null when the rows cannot be added. `currency` is the code, "" if unknown, or null if mixed. */
  function totals(rows) {
    const t = { spend: 0, impressions: 0, clicks: 0, conversions: 0 };
    rows.forEach((r) => KEYS.forEach((k) => (t[k] += r[k])));
    const keys = new Set(rows.map(moneyKey));
    t.currency = keys.size > 1 ? null : rows.length ? rows[0].currency || "" : "";
    t.spend = keys.size > 1 ? null : Math.round(t.spend * 100) / 100;
    t.ctr = t.impressions ? (t.clicks / t.impressions) * 100 : null;
    t.cpc = t.clicks && t.spend !== null ? t.spend / t.clicks : null;
    t.cpa = t.conversions && t.spend !== null ? t.spend / t.conversions : null;
    return t;
  }

  function group(rows, key) {
    const by = new Map();
    rows.forEach((r) => by.set(r[key], (by.get(r[key]) || []).concat(r)));
    return [...by];
  }

  /* Percent change against the period just before, or null if that period is not complete. */
  function change(rows, days, key) {
    if (!days.length) return null;
    const step = (day, back) => (typeof day === "number" ? day - back
      : new Date(Date.parse(`${day}T00:00:00Z`) - back * 864e5).toISOString().slice(0, 10));
    const before = new Set(days.map((d) => step(d, days.length)));
    const earlier = rows.filter((r) => before.has(r.day));
    if (new Set(earlier.map((r) => r.day)).size < days.length) return null;
    const now = new Set(days);
    const later = rows.filter((r) => now.has(r.day));
    /* Money in two periods is compared only if all of it can be added together. */
    if ((key === "spend" || key === "cpc") && totals(earlier.concat(later)).spend === null) return null;
    const a = totals(earlier)[key], b = totals(later)[key];
    return a && b !== null ? ((b - a) / a) * 100 : null;
  }

  /* The state of one platform inside a practice campaign. */
  const adState = (ad, connected) => (!connected.includes(ad.platform) ? "Disconnected" : ad.on ? "Running" : "Paused");
  /* A campaign is Active while at least one of its platforms is running. */
  function campaignState(campaign, connected) {
    const running = campaign.ads.filter((a) => adState(a, connected) === "Running").length;
    return { status: running ? "Active" : "Paused", running, total: campaign.ads.length };
  }

  /* Filters campaign table rows and sorts them. Empty filters match everything; empty values sort last. */
  function arrange(rows, { q = "", platform = "", status = "", sort = "spend", down = true } = {}) {
    const needle = q.trim().toLowerCase();
    const found = rows.filter((r) => (!needle || r.name.toLowerCase().includes(needle))
      && (!platform || r.platforms.includes(platform)) && (!status || r.status === status));
    const value = (r) => (sort === "name" || sort === "status" ? r[sort] : sort === "platform" ? r.platforms.join(", ")
      : sort === "budget" ? r.budget : r.t[sort]);
    if (sort === "created") return found;
    return found.sort((a, b) => {
      if (sort === "spend" || sort === "cpa") {
        const byCurrency = String(a.t.currency).localeCompare(String(b.t.currency));
        if (byCurrency) return byCurrency;
      }
      const x = value(a), y = value(b);
      if (x === null || y === null) return (x === null) - (y === null);
      return (typeof x === "string" ? x.localeCompare(y) : x - y) * (down ? -1 : 1);
    });
  }

  const api = { practiceRows, importedRows, period, totals, group, change, arrange, moneyParts, adState, campaignState };
  if (typeof module !== "undefined") module.exports = api;
  else root.OverviewData = api;
})(this);
