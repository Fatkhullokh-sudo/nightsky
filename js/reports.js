/* Analytics: your NightSky orders plus files exported from ad and analytics services. Browser and Node. */
(function (root) {
  "use strict";

  /* Reads CSV or tab-separated text, with quoted fields. */
  function parseCSV(text) {
    const clean = text.replace(/^\uFEFF/, "");
    const head = clean.split("\n").slice(0, 5).join("\n");
    const delimiter = ["\t", ";", ","].sort((a, b) => head.split(b).length - head.split(a).length)[0];
    const rows = [];
    let row = [], cell = "", quoted = false;
    for (let i = 0; i < clean.length; i++) {
      const c = clean[i];
      if (quoted) {
        if (c === '"' && clean[i + 1] === '"') { cell += '"'; i++; }
        else if (c === '"') quoted = false;
        else cell += c;
      } else if (c === '"' && cell === "") quoted = true;
      else if (c === delimiter) { row.push(cell); cell = ""; }
      else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
      else if (c !== "\r") cell += c;
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => r.some((x) => x.trim() !== ""));
  }

  /* Column names used by Google Ads, Meta, Yandex and analytics exports (English and Russian). */
  const COLUMNS = {
    day: [/^day$/, /^date$/, /^дата/, /^день$/, /^reporting starts$/],
    campaignId: [/^campaign id$/, /^id кампании$/, /^№ кампании$/, /^номер кампании$/],
    currency: [/^currency( code| \(code\))?$/, /^валюта$/],
    campaign: [/^campaign( name)?$/, /^кампания$/, /^название кампании$/, /^source \/ medium$/, /^session campaign$/],
    impressions: [/^impr(\.|essions)?$/, /^показы$/, /^views$/, /^pageviews$/, /^просмотры$/],
    clicks: [/^clicks( \(all\))?$/, /^link clicks$/, /^клики$/, /^sessions$/, /^визиты$/],
    spend: [/^cost( \([a-z]{3}\))?$/, /^spend( \([a-z]{3}\))?$/, /^amount spent( \(.+\))?$/, /^расход/],
    conversions: [/^conv(\.|ersions)$/, /^results$/, /^key events$/, /^конверсии$/, /^достижения цел/],
  };

  const number = (s) => {
    let t = String(s || "").replace(/[^\d.,-]/g, "");
    if (t.includes(",") && t.includes(".")) t = t.replace(/,/g, "");
    else if (/^-?\d{1,3}(,\d{3})+$/.test(t)) t = t.replace(/,/g, "");
    else t = t.replace(",", ".");
    const n = Number(t);
    return Number.isFinite(n) && n > 0 ? n : 0;
  };

  const date = (s) => {
    const t = String(s || "").trim();
    let m = t.match(/^(\d{4})-?(\d{2})-?(\d{2})$/);
    if (m) m = [m[1], m[2], m[3]];
    else {
      const d = t.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
      if (!d) return null;
      m = [d[3], d[2].padStart(2, "0"), d[1].padStart(2, "0")];
    }
    const iso = m.join("-");
    const check = new Date(`${iso}T00:00:00Z`);
    return !Number.isNaN(check.getTime()) && check.toISOString().startsWith(iso) ? iso : null;
  };

  /* A three-letter currency code we recognise, or "" for unknown. Symbols such as $ are not guessed. */
  const CODES = new Set(Intl.supportedValuesOf("currency"));
  const code = (s) => {
    const t = String(s || "").trim().toUpperCase();
    return CODES.has(t) ? t : "";
  };

  /* Returns rows ready to save, one per day and campaign, or an error.
     campaign_id and currency are present only when the file gives them. */
  function mapRows(table) {
    const at = {};
    const headerRow = table.findIndex((r) => {
      Object.keys(COLUMNS).forEach((k) => {
        at[k] = r.findIndex((h) => COLUMNS[k].some((re) => re.test(h.trim().toLowerCase())));
      });
      return at.day >= 0 && (at.impressions >= 0 || at.clicks >= 0 || at.spend >= 0);
    });
    if (headerRow < 0) return { rows: [], error: "The file needs a date column and at least one of impressions, clicks or cost." };
    /* Some exports name the currency only in the money heading: "Amount spent (USD)". */
    const headed = at.spend >= 0 ? code((table[headerRow][at.spend].match(/\(([A-Za-z]{3})\)/) || [])[1]) : "";
    const by = new Map();
    let mixed = false, rounded = false;
    table.slice(headerRow + 1).forEach((r) => {
      const day = date(r[at.day]);
      if (!day) return; /* totals and blank lines */
      const campaign = at.campaign >= 0 ? String(r[at.campaign] || "").trim().slice(0, 200) : "";
      /* Spreadsheet exports may write IDs as ="123". */
      const id = at.campaignId >= 0 ? String(r[at.campaignId] || "").replace(/^="?|"$/g, "").trim().slice(0, 100) : "";
      const currency = (at.currency >= 0 && code(r[at.currency])) || headed;
      if (/^\d+([.,]\d+)?e\+\d+$/i.test(id)) rounded = true;
      const key = JSON.stringify([day, !!id, id || campaign]);
      const sum = by.get(key) || { day, campaign, impressions: 0, clicks: 0, spend: 0, conversions: 0,
        ...(id && { campaign_id: id }), ...(currency && { currency }) };
      if ((sum.currency || "") !== currency) mixed = true;
      ["impressions", "clicks", "spend", "conversions"].forEach((k) => { if (at[k] >= 0) sum[k] += number(r[at[k]]); });
      by.set(key, sum);
    });
    if (rounded) return { rows: [], error: "A spreadsheet rounded the campaign IDs (for example 1.2E+11), so campaigns cannot be told apart. Export the file again and do not resave it." };
    if (mixed) return { rows: [], error: "One campaign has two currencies on the same day, so the amounts cannot be added. Export one currency at a time." };
    const rows = [...by.values()].map((x) => Object.assign(x, {
      impressions: Math.round(x.impressions), clicks: Math.round(x.clicks),
    }));
    return rows.length ? { rows } : { rows, error: "No dated rows found. Use dates like 2026-12-24 or 24.12.2026." };
  }

  /* Totals and the usual ratios. A ratio is null when it cannot be worked out. */
  function summarize(rows) {
    const t = { impressions: 0, clicks: 0, spend: 0, conversions: 0 };
    rows.forEach((r) => Object.keys(t).forEach((k) => (t[k] += Number(r[k]) || 0)));
    const div = (a, b, times = 1) => (b ? (a / b) * times : null);
    return Object.assign(t, {
      ctr: div(t.clicks, t.impressions, 100), cpc: div(t.spend, t.clicks),
      cpm: div(t.spend, t.impressions, 1000), cpa: div(t.spend, t.conversions),
    });
  }

  function utmLink(page, source, medium, campaign) {
    let url;
    try { url = new URL(page); } catch (e) { return ""; }
    if (!/^https?:$/.test(url.protocol) || !source || !campaign) return "";
    Object.entries({ utm_source: source, utm_medium: medium, utm_campaign: campaign })
      .forEach(([k, v]) => v && url.searchParams.set(k, v));
    return url.href;
  }

  const api = { parseCSV, mapRows, summarize, utmLink };
  if (typeof module !== "undefined") { module.exports = api; return; }

  const $ = (id) => document.getElementById(id);
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text || "" }, props);
  const num = (n) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  const money = (n) => "$" + num(n);
  let db = null, say = () => {}, imported = [], own = [];

  function shown() {
    const days = +$("aPeriod").value;
    const since = days ? new Date(Date.now() - days * 864e5).toISOString().slice(0, 10) : "";
    const source = $("aSource").value;
    return own.concat(imported).filter((r) => r.day >= since && (!source || r.source === source));
  }

  function table(id, label, groups) {
    const head = el("tr");
    [label, "Impressions", "Clicks", "CTR", "Cost", "Conversions", "Cost per conversion"].forEach((h) => head.append(el("th", h)));
    const rows = groups.map(([name, list]) => {
      const s = summarize(list);
      const tr = el("tr");
      const first = el("td", name);
      if (label === "Campaign") first.setAttribute("data-no-i18n", "");
      tr.append(first, ...[num(s.impressions), num(s.clicks), s.ctr === null ? "-" : `${num(s.ctr)}%`, money(s.spend),
        num(s.conversions), s.cpa === null ? "-" : money(s.cpa)].map((v) => el("td", v)));
      return tr;
    });
    $(id).replaceChildren(head, ...rows);
  }

  const group = (rows, key) => {
    const by = new Map();
    rows.forEach((r) => by.set(r[key], (by.get(r[key]) || []).concat(r)));
    return [...by];
  };

  function draw() {
    const rows = shown();
    const s = summarize(rows);
    const show = (v, f) => (v === null ? "-" : f(v));
    $("kpis").replaceChildren(...[
      ["Impressions", num(s.impressions)], ["Clicks", num(s.clicks)], ["CTR", show(s.ctr, (v) => `${num(v)}%`)],
      ["Cost", money(s.spend)], ["Cost per click", show(s.cpc, money)], ["Cost per 1,000 impressions", show(s.cpm, money)],
      ["Conversions", num(s.conversions)], ["Cost per conversion", show(s.cpa, money)],
    ].map(([label, value]) => {
      const t = el("div", "", { className: "tile" });
      t.append(el("b", value), el("span", label));
      return t;
    }));

    const metric = $("aMetric").value;
    const days = group(rows, "day").sort((a, b) => a[0].localeCompare(b[0])).slice(-60)
      .map(([day, list]) => [day, summarize(list)[metric]]);
    const max = Math.max(0, ...days.map(([, v]) => v));
    $("trend").replaceChildren(...(max ? days.map(([day, v]) => {
      const col = el("i", "", { title: `${day}: ${num(v)}` });
      col.style.height = `${Math.max(2, (v / max) * 100)}%`;
      return col;
    }) : [el("p", "No data for this period yet.")]));
    $("trendRange").textContent = max ? `${days[0][0]} - ${days[days.length - 1][0]}, max ${num(max)}` : "";

    table("bySource", "Source", group(rows, "source"));
    table("byCampaign", "Campaign", group(rows, "campaign").filter(([c]) => c)
      .sort((a, b) => summarize(b[1]).spend - summarize(a[1]).spend).slice(0, 20));
  }

  async function load() {
    const { data, error } = await db.from("ad_stats").select("*").order("day");
    if (error) return say(error.message);
    imported = data;
    draw();
  }

  $("csvImport").onclick = async () => {
    const file = $("csvFile").files[0];
    const tell = (text) => ($("csvMsg").textContent = text);
    if (!file) return tell("Choose a file first.");
    if (file.size > 2e6) return tell("The file is too large. Export a shorter period.");
    const bytes = await file.arrayBuffer();
    const head = new Uint8Array(bytes.slice(0, 2));
    const text = new TextDecoder(head[0] === 255 && head[1] === 254 ? "utf-16le" : "utf-8").decode(bytes);
    const { rows, error } = mapRows(parseCSV(text));
    if (error) return tell(error);
    const source = $("csvSource").value;
    const result = await root.ImportSave.save(db, source, rows.slice(0, 5000));
    /* This page draws all money as $, so say when the file is in something else. */
    const other = [...new Set(rows.map((r) => r.currency).filter((c) => c && c !== "USD"))];
    const notes = !result.saved ? "" :
      (other.length ? ` Note: this page shows money as $, but the file is in ${other.join(", ")}.` : "") +
      (rows.length > 5000 ? ` Only the first 5000 of ${rows.length} rows were imported.` : "");
    tell(result.message + notes);
    if (!result.saved) return;
    $("csvFile").value = "";
    await load();
  };

  $("csvClear").onclick = async () => {
    const source = $("csvSource").value;
    if (!window.confirm(`${root.Settings.t("Delete all imported data from")} ${source}?`)) return;
    const { error } = await db.from("ad_stats").delete().eq("source", source);
    if (error) return say(error.message);
    $("csvMsg").textContent = "Deleted.";
    await load();
  };

  const link = () => {
    const url = utmLink($("utmPage").value.trim(), $("utmSource").value.trim(), $("utmMedium").value.trim(), $("utmCampaign").value.trim());
    $("utmOut").textContent = url || "Fill in the page address, source and campaign name.";
    $("utmCopy").disabled = !url;
  };
  ["utmPage", "utmSource", "utmMedium", "utmCampaign"].forEach((id) => $(id).addEventListener("input", link));
  $("utmCopy").onclick = async () => {
    try { await navigator.clipboard.writeText($("utmOut").textContent); say("Link copied."); }
    catch (e) { say("Select the link and copy it."); }
  };
  ["aPeriod", "aSource", "aMetric"].forEach((id) => $(id).addEventListener("change", draw));
  link();

  root.Analytics = Object.assign(api, {
    async start(client, tell) { db = client; say = tell; imported = []; await load(); },
    /* NightSky results: cost, views and leads of paid orders, dated when they were paid. */
    orders(list) {
      own = list.filter((o) => ["paid", "live", "proof_sent", "completed"].includes(o.status)).map((o) => {
        const paid = (o.order_events || []).find((e) => e.status === "paid");
        return {
          source: "NightSky", day: String((paid && paid.at) || new Date().toISOString()).slice(0, 10),
          campaign: o.listings.name, impressions: o.views, clicks: 0, spend: Number(o.cost), conversions: o.leads,
        };
      });
      draw();
    },
  });
})(this);
