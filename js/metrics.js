/* The one set of money, metric and date rules for Analytics and Overview. Browser and Node. */
(function (root) {
  "use strict";
  const DONE = ["paid", "live", "proof_sent", "completed"]; /* order statuses that count */
  const NUMBERS = ["impressions", "clicks", "spend", "conversions"];

  /* Three kinds of source count different things, so their numbers are kept apart:
     advertising platforms, web analytics, and NightSky's own listings. */
  const kindOf = (source) => (source === "NightSky" ? "listing"
    : source === "Google Analytics" || source === "Yandex Metrica" ? "web" : "ads");
  const LABELS = {
    ads: {},
    web: { impressions: "Page views", clicks: "Visits", conversions: "Analytics events" },
    listing: { impressions: "Listing views", conversions: "Leads" },
  };
  const FIELDS = {
    ads: { impressions: "impressions", clicks: "clicks", conversions: "conversions" },
    web: { impressions: "pageViews", clicks: "visits", conversions: "events" },
    listing: { impressions: "listingViews", conversions: "leads" },
  };
  /* A metric of a summary, read according to the kind of source. null: not available. */
  const metricOf = (summary, kind, metric) => (metric === "spend" ? summary.spend
    : FIELDS[kind][metric] ? summary[FIELDS[kind][metric]] : null);

  /* Only NightSky orders are known to be in USD. Imported files do not record a currency. */
  const currencyOf = (source) => (source === "NightSky" ? "USD" : null);
  const tracksClicks = (source) => kindOf(source) === "ads";

  const has = (row, key) => row[key] !== null && !(row.missing || []).includes(key);
  /* null when no row has the number: that is "not available", which is not the same as 0. */
  const total = (rows, key) => {
    const known = rows.filter((r) => has(r, key));
    return known.length ? known.reduce((n, r) => n + (Number(r[key]) || 0), 0) : null;
  };

  /* Totals and ratios. Spend is added only when it is known to be one currency: NightSky orders, or
     the rows of one imported report of one source. A media owner's orders are income, never spend. */
  function summarize(rows) {
    const of = (kind) => rows.filter((r) => kindOf(r.source) === kind);
    const ads = of("ads"), web = of("web"), listing = of("listing");
    /* a row of an unknown file is a report of its own */
    const reports = new Set(rows.filter((r) => Number(r.spend) > 0)
      .map((r, i) => (r.source === "NightSky" ? "" : r.report ?? `row ${i}`)));
    const oneMoney = new Set(rows.map((r) => r.source)).size === 1 && reports.size <= 1 && rows.every((r) => has(r, "spend"));
    const spend = oneMoney ? total(rows, "spend") : null;
    /* A ratio needs both numbers from every row it covers. */
    const ratio = (top, list, key, times = 1) => {
      const bottom = total(list, key);
      return top !== null && list.length && bottom && list.every((r) => has(r, key)) ? (top / bottom) * times : null;
    };
    const clicked = ads.filter((r) => has(r, "clicks") && has(r, "impressions"));
    const shown = total(clicked, "impressions");
    return {
      spend, income: total(listing.filter((r) => r.income !== undefined), "income"),
      impressions: total(ads, "impressions"), clicks: total(ads, "clicks"), conversions: total(ads, "conversions"),
      pageViews: total(web, "impressions"), visits: total(web, "clicks"), events: total(web, "conversions"),
      listingViews: total(listing, "impressions"), leads: total(listing, "conversions"),
      ctr: shown ? (total(clicked, "clicks") / shown) * 100 : null,
      cpc: ratio(spend, ads, "clicks"), cpm: ratio(spend, ads, "impressions", 1000),
      cpa: ratio(spend, ads, "conversions"), cpl: ratio(spend, listing, "conversions"),
    };
  }

  /* Which file each imported row came from, and which columns that file did not have. The database
     has no place for either, so the browser remembers them. A row whose amount has changed since is
     treated as coming from an unknown file. */
  const rowKey = (r) => JSON.stringify([r.source, r.day, r.campaign]);
  const fileId = (text) => {
    let h = 5381;
    for (let i = 0; i < text.length; i++) h = (h * 33 + text.charCodeAt(i)) >>> 0;
    return `${h.toString(36)}-${text.length}`;
  };
  function withReports(rows, memory) {
    return rows.map((r) => {
      const known = memory.rows[rowKey(r)];
      if (!known || Math.abs(known[1] - Number(r.spend)) >= 0.01) return r;
      return Object.assign({}, r, { report: known[0], missing: (memory.missing || {})[known[0]] || [] });
    });
  }

  /* One group per source and campaign name: the same name on another platform is another campaign. */
  function byCampaign(rows) {
    const by = new Map();
    rows.filter((r) => r.campaign).forEach((r) => {
      const key = JSON.stringify([r.source, r.campaign]);
      if (!by.has(key)) by.set(key, { source: r.source, name: r.campaign, rows: [] });
      by.get(key).rows.push(r);
    });
    return [...by.values()];
  }

  /* Calendar days are Tashkent days. null when there is no usable time. */
  const format = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent", year: "numeric", month: "2-digit", day: "2-digit" });
  const dayOf = (at) => {
    const time = at === null || at === undefined || at === "" ? NaN : new Date(at).getTime();
    return Number.isNaN(time) ? null : format.format(time);
  };
  const since = (days, now = Date.now()) => (days ? dayOf(now - days * 864e5) : "");
  /* A row without a date belongs to "All time" only. */
  const inPeriod = (row, from) => !from || (row.day !== null && row.day >= from);

  /* Order results, dated by the day the order was marked as paid. No such record: no date. */
  function orderRows(orders, role) {
    return orders.filter((o) => DONE.includes(o.status)).map((o) => {
      const marked = (o.order_events || []).find((e) => e.status === "paid");
      const money = role === "partner" ? { spend: null, income: Number(o.cost) } : { spend: Number(o.cost) };
      return Object.assign({
        source: "NightSky", day: dayOf(marked && marked.at), campaign: o.listings.name,
        impressions: o.views, clicks: null, conversions: o.leads,
      }, money);
    });
  }

  /* The service answers with at most 1,000 rows at a time, so ask until nothing is left.
     `query` makes a new, ordered request each time. */
  async function loadAll(query) {
    const all = [], seen = new Set();
    let from = 0;
    for (;;) {
      const { data, error } = await query().range(from, from + 999);
      if (error) return { data: null, error };
      if (!data.length) return { data: all, error: null };
      from += data.length;
      data.forEach((row) => {
        if (row.id !== undefined && seen.has(row.id)) return; /* moved down by a new row */
        seen.add(row.id);
        all.push(row);
      });
    }
  }

  const api = { DONE, NUMBERS, LABELS, kindOf, metricOf, currencyOf, tracksClicks, summarize, rowKey, fileId, withReports,
    byCampaign, dayOf, since, inPeriod, orderRows, loadAll };
  if (typeof module !== "undefined") module.exports = api;
  else root.Metrics = api;
})(this);
