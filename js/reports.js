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
    id: [/^campaign id$/, /^id кампании$/, /^идентификатор кампании$/, /^№ кампании$/],
    campaign: [/^campaign( name)?$/, /^кампания$/, /^название кампании$/, /^source \/ medium$/, /^session campaign$/],
    impressions: [/^impr(\.|essions)?$/, /^показы$/, /^views$/, /^pageviews$/, /^просмотры$/],
    clicks: [/^clicks( \(all\))?$/, /^link clicks$/, /^клики$/, /^sessions$/, /^визиты$/],
    spend: [/^cost$/, /^spend$/, /^amount spent( \(.+\))?$/, /^расход/],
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

  /* Returns rows ready to save, one per day and campaign, or an error. */
  function mapRows(table) {
    const at = {};
    const headerRow = table.findIndex((r) => {
      Object.keys(COLUMNS).forEach((k) => {
        at[k] = r.findIndex((h) => COLUMNS[k].some((re) => re.test(h.trim().toLowerCase())));
      });
      return at.day >= 0 && (at.impressions >= 0 || at.clicks >= 0 || at.spend >= 0);
    });
    if (headerRow < 0) return { rows: [], error: "The file needs a date column and at least one of impressions, clicks or cost." };
    const nameOf = (r) => (at.campaign >= 0 ? String(r[at.campaign] || "").trim() : "");
    const idOf = (r) => (at.id >= 0 ? String(r[at.id] || "").trim() : "");
    /* Names the file uses for more than one campaign ID. Only these get the ID added to the name. */
    const ids = new Map();
    table.slice(headerRow + 1).forEach((r) => {
      if (date(r[at.day]) && idOf(r)) ids.set(nameOf(r), (ids.get(nameOf(r)) || new Set()).add(idOf(r)));
    });
    const by = new Map();
    table.slice(headerRow + 1).forEach((r) => {
      const day = date(r[at.day]);
      if (!day) return; /* totals and blank lines */
      const shared = idOf(r) && ids.get(nameOf(r)).size > 1;
      const suffix = shared ? ` (ID ${idOf(r).slice(0, 40)})` : "";
      const campaign = nameOf(r).slice(0, 200 - suffix.length) + suffix;
      const key = `${day}|${campaign}`;
      const sum = by.get(key) || { day, campaign, impressions: 0, clicks: 0, spend: 0, conversions: 0 };
      ["impressions", "clicks", "spend", "conversions"].forEach((k) => { if (at[k] >= 0) sum[k] += number(r[at[k]]); });
      by.set(key, sum);
    });
    const rows = [...by.values()].map((x) => Object.assign(x, {
      impressions: Math.round(x.impressions), clicks: Math.round(x.clicks),
    }));
    return rows.length ? { rows } : { rows, error: "No dated rows found. Use dates like 2026-12-24 or 24.12.2026." };
  }

  /* Only NightSky orders are known to be in USD. Imported files do not record a currency. */
  const currencyOf = (source) => (source === "NightSky" ? "USD" : null);

  /* NightSky orders have no click tracking. In analytics exports "clicks" are visits and
     "impressions" are page views, so a click-through rate would mean nothing there either. */
  const tracksClicks = (source) => !["NightSky", "Google Analytics", "Yandex Metrica"].includes(source);

  /* Totals and the usual ratios. A ratio is null when it cannot be worked out.
     Money is added only when it is known to be one currency: NightSky orders, or the rows of one
     imported report of one source. Otherwise spend is null, and so are the costs. */
  function summarize(rows) {
    const t = { impressions: 0, clicks: 0, spend: 0, conversions: 0 };
    rows.forEach((r) => Object.keys(t).forEach((k) => (t[k] += Number(r[k]) || 0)));
    const paid = rows.filter((r) => Number(r.spend) > 0);
    /* a row of an unknown file is a report of its own */
    const reports = new Set(paid.map((r, i) => (r.source === "NightSky" ? "" : r.report ?? `row ${i}`)));
    if (new Set(rows.map((r) => r.source)).size > 1 || reports.size > 1) t.spend = null;
    const div = (a, b, times = 1) => (a !== null && b ? (a / b) * times : null);
    const tracked = rows.filter((r) => tracksClicks(r.source));
    const sum = (list, k) => list.reduce((n, r) => n + (Number(r[k]) || 0), 0);
    return Object.assign(t, {
      clicks: rows.length && rows.every((r) => r.source === "NightSky") ? null : t.clicks,
      ctr: div(sum(tracked, "clicks"), sum(tracked, "impressions"), 100), cpc: div(t.spend, t.clicks),
      cpm: div(t.spend, t.impressions, 1000), cpa: div(t.spend, t.conversions),
    });
  }

  /* Which file each imported row came from. The database has no column for it, so this browser
     remembers it. A row whose amount has changed since is treated as coming from an unknown file. */
  const rowKey = (r) => JSON.stringify([r.source, r.day, r.campaign]);
  const fileId = (text) => {
    let h = 5381;
    for (let i = 0; i < text.length; i++) h = (h * 33 + text.charCodeAt(i)) >>> 0;
    return `${h.toString(36)}-${text.length}`;
  };
  function withReports(rows, memory) {
    return rows.map((r) => {
      const known = memory.rows[rowKey(r)];
      return known && Math.abs(known[1] - Number(r.spend)) < 0.01 ? Object.assign({}, r, { report: known[0] }) : r;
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

  function utmLink(page, source, medium, campaign) {
    let url;
    try { url = new URL(page); } catch (e) { return ""; }
    if (!/^https?:$/.test(url.protocol) || !source || !campaign) return "";
    Object.entries({ utm_source: source, utm_medium: medium, utm_campaign: campaign })
      .forEach(([k, v]) => v && url.searchParams.set(k, v));
    return url.href;
  }

  const api = { parseCSV, mapRows, summarize, byCampaign, currencyOf, tracksClicks, fileId, withReports, utmLink };
  if (typeof module !== "undefined") { module.exports = api; return; }

  const $ = (id) => document.getElementById(id);
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text || "" }, props);
  const num = (n) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  const money = (n, source) => (currencyOf(source) === "USD" ? "$" : "") + num(n);
  /* The words under an amount whose currency is not known. */
  const unknown = (source) => (currencyOf(source) ? [] : [el("small", "Currency not recorded")]);
  let db = null, say = () => {}, imported = [], own = [];
  const MEMORY = "ns-imports";
  const memory = () => {
    try { const m = JSON.parse(localStorage.getItem(MEMORY)); if (m && m.rows && m.files) return m; } catch (e) { /* start again */ }
    return { files: {}, rows: {} };
  };
  function remember(source, name, text, rows) {
    const m = memory(), id = fileId(text);
    m.files[id] = name;
    rows.forEach((r) => (m.rows[rowKey(Object.assign({ source }, r))] = [id, r.spend]));
    try { localStorage.setItem(MEMORY, JSON.stringify(m)); } catch (e) { /* full or blocked: totals stay hidden */ }
  }

  function shown() {
    const days = +$("aPeriod").value;
    const since = days ? new Date(Date.now() - days * 864e5).toISOString().slice(0, 10) : "";
    const source = $("aSource").value;
    return own.concat(withReports(imported, memory())).filter((r) => r.day >= since && (!source || r.source === source));
  }

  /* A cost cell or tile value: "-" when there is no single currency to show it in. */
  const costCell = (value, source) => {
    const td = el("td", value === null ? "Not available" : money(value, source));
    if (value !== null) td.append(...unknown(source));
    return td;
  };

  /* Each entry is one line: its name cells, the one source it belongs to, and its rows. */
  function table(id, labels, entries) {
    const head = el("tr");
    [...labels, "Impressions", "Clicks", "CTR", "Cost", "Conversions", "Cost per conversion"].forEach((h) => head.append(el("th", h)));
    const lines = entries.map(({ names, source, rows }) => {
      const s = summarize(rows);
      const tr = el("tr");
      names.forEach((name, i) => {
        const cell = el("td", name);
        if (labels[i] === "Campaign") cell.setAttribute("data-no-i18n", "");
        tr.append(cell);
      });
      tr.append(el("td", num(s.impressions)), el("td", s.clicks === null ? "Not available" : num(s.clicks)),
        el("td", s.ctr === null ? "Not available" : `${num(s.ctr)}%`),
        costCell(s.spend, source), el("td", num(s.conversions)), costCell(s.cpa, source));
      return tr;
    });
    fill(id, head, lines);
  }

  /* Puts the table in place. Each cell also carries its column name, shown when rows become
     cards on narrow screens; the roles keep it a table for screen readers there. */
  function fill(id, head, lines) {
    const titles = [...head.cells].map((th) => th.textContent);
    $(id).setAttribute("role", "table");
    [head, ...lines].forEach((tr, i) => {
      tr.setAttribute("role", "row");
      [...tr.cells].forEach((cell, n) => {
        cell.setAttribute("role", i ? "cell" : "columnheader");
        if (i && n > 0) cell.prepend(el("span", titles[n], { className: "label" }));
      });
    });
    $(id).replaceChildren(head, ...lines);
  }

  const group = (rows, key) => {
    const by = new Map();
    rows.forEach((r) => by.set(r[key], (by.get(r[key]) || []).concat(r)));
    return [...by];
  };

  const tile = (label, value, ...notes) => {
    const box = el("div", "", { className: "tile" });
    box.append(el("b", value), el("span", label), ...notes);
    return box;
  };

  /* Imported money, one line per file: the one place where amounts of several files are listed. */
  function drawReports(rows) {
    const files = memory().files;
    const lines = group(rows.filter((r) => r.source !== "NightSky").map((r) => Object.assign({}, r, { line: JSON.stringify([r.source, r.report || ""]) })), "line")
      .map(([, list]) => {
        const { source, report } = list[0];
        const tr = el("tr");
        const name = el("td", report ? files[report] || report : "File not recorded");
        if (report) name.setAttribute("data-no-i18n", "");
        const days = list.map((r) => r.day).sort();
        tr.append(name, el("td", source), el("td", `${days[0]} - ${days[days.length - 1]}`),
          costCell(report ? summarize(list).spend : null, source));
        return tr;
      });
    const head = el("tr");
    ["File", "Source", "Days", "Cost"].forEach((h) => head.append(el("th", h)));
    $("reportsBox").hidden = !lines.length;
    fill("byReport", head, lines);
    $("reportsHint").hidden = rows.every((r) => r.source === "NightSky" || r.report);
  }

  const NAMES = { spend: "Cost", impressions: "Impressions", clicks: "Clicks", conversions: "Conversions" };
  const isWeb = (source) => source === "Google Analytics" || source === "Yandex Metrica";

  /* One line per source. Bars compare only like with like: never money of unknown currencies,
     and never web page views or visits against ad results. */
  function drawComparison(bySource, metric) {
    const items = bySource.map(([source, list]) => ({ source, value: summarize(list)[metric] }));
    const barred = (x) => metric !== "spend" && !isWeb(x.source) && x.value !== null;
    const max = Math.max(0, ...items.filter(barred).map((x) => x.value));
    $("compare").replaceChildren(...items.map((x) => {
      const li = el("li");
      const value = el("b", x.value === null ? "Not available" : metric === "spend" ? money(x.value, x.source) : num(x.value));
      if (metric === "spend" && x.value !== null) value.append(...unknown(x.source));
      const track = el("span", "", { className: "track" });
      track.setAttribute("aria-hidden", "true");
      if (barred(x) && max) {
        const fill = el("i");
        fill.style.width = `${(x.value / max) * 100}%`;
        track.append(fill);
      }
      if (!barred(x)) track.className = "track none";
      li.append(el("span", x.source), track, value);
      return li;
    }));
    const notes = [];
    if (metric === "spend") notes.push("Amounts are not compared by size: their currencies may differ.");
    else if (items.some((x) => isWeb(x.source))) notes.push("Web analytics sources count page views and visits, so they get no bar.");
    if (metric === "conversions" && items.some((x) => x.source === "NightSky")) notes.push("For NightSky orders these are leads.");
    $("compareNote").replaceChildren(...notes.map((n) => el("span", n, { className: "block" })));
  }

  /* One column per calendar day, so that a day without data is not mistaken for a day of zero. */
  function drawTrend(rows, bySource, s) {
    const metric = $("aMetric").value;
    const only = bySource.length === 1 ? bySource[0][0] : null;
    $("trendTitle").replaceChildren(el("span", "Daily values"), ": ", el("span", NAMES[metric]), ", ", el("span", $("aSource").value || "All sources"));
    const byDay = new Map(group(rows, "day"));
    const dates = [...byDay.keys()].sort();
    const all = [];
    for (let t = Date.parse(dates[0]); t <= Date.parse(dates[dates.length - 1]); t += 864e5) all.push(new Date(t).toISOString().slice(0, 10));
    const days = all.slice(-60).map((day) => [day, byDay.has(day) ? summarize(byDay.get(day))[metric] : undefined]);
    const amount = (v) => (metric === "spend" ? money(v, only) : num(v));
    const words = (v) => (v === undefined ? "No data" : v === null ? "Not available" : amount(v));

    let message = "";
    if (metric === "spend" && s.spend === null) {
      message = bySource.length > 1 ? "Choose one source to see costs." : "Costs from different reports are not added. See Cost by report.";
    } else if (days.every(([, v]) => v === null || v === undefined)) message = "This metric is not available for this source.";
    const max = message ? 0 : Math.max(0, ...days.map(([, v]) => v || 0));

    $("trend").replaceChildren(...(message ? [el("p", message)] : days.map(([day, v]) => {
      const col = el("i", "", { title: `${day}: ${words(v)}`, className: v === undefined || v === null ? "gap" : v === 0 ? "zero" : "" });
      if (v > 0) col.style.height = `${Math.max(2, (v / max) * 100)}%`;
      return col;
    })));
    $("trend").setAttribute("role", message ? "status" : "img");
    if (message) $("trend").removeAttribute("aria-labelledby");
    else $("trend").setAttribute("aria-labelledby", "trendTitle trendRange");
    $("trendRange").textContent = message ? "" : `${days[0][0]} - ${days[days.length - 1][0]}, max ${amount(max)}`;
    $("trendCurrency").textContent = !message && metric === "spend" && !currencyOf(only) ? "Currency not recorded" : "";
    $("trendLegend").hidden = $("trendData").hidden = !!message;
    const head = el("tr");
    head.append(el("th", "Day"), el("th", NAMES[metric]));
    $("trendTable").replaceChildren(head, ...(message ? [] : days.map(([day, v]) => {
      const tr = el("tr");
      tr.append(el("td", day), el("td", words(v)));
      return tr;
    })));
  }

  function draw() {
    const rows = shown();
    $("aReset").disabled = $("aPeriod").value === "30" && !$("aSource").value && $("aMetric").value === "spend";
    $("aEmpty").hidden = rows.length > 0;
    $("aResults").hidden = !rows.length;
    if (!rows.length) {
      const any = own.length + imported.length > 0;
      $("aEmptyText").textContent = any ? "No data matches these filters." : "No analytics data yet.";
      $("aEmptyImport").hidden = any;
      return;
    }
    const s = summarize(rows);
    const show = (v, f) => (v === null ? "Not available" : f(v));
    const bySource = group(rows, "source").sort((a, b) => a[0].localeCompare(b[0]));
    const only = bySource.length === 1 ? bySource[0][0] : null;

    /* One cost tile per source, so that NightSky dollars and imported amounts are never added up. */
    const several = () => el("small", "Costs from different reports are not added. See Cost by report.");
    const costs = bySource.map(([source, list]) => {
      const total = summarize(list).spend;
      return tile("Cost", show(total, (v) => money(v, source)), el("small", source), ...(total === null ? [several()] : unknown(source)));
    });
    const why = () => (bySource.length > 1 ? [el("small", "Choose one source to see costs.")] : s.spend === null ? [several()] : []);
    const cost = (label, v) => tile(label, show(v, (x) => money(x, only)), ...(v !== null ? unknown(only) : why()));
    const skipped = s.ctr !== null && rows.some((r) => !tracksClicks(r.source));
    $("kpis").replaceChildren(
      tile("Impressions", num(s.impressions)), tile("Clicks", s.clicks === null ? "Not available" : num(s.clicks)),
      tile("CTR", s.ctr === null ? "Not available" : `${num(s.ctr)}%`,
        ...(skipped ? [el("small", "Excludes sources without click tracking.")] : [])),
      ...costs,
      cost("Cost per click", s.cpc), cost("Cost per 1,000 impressions", s.cpm),
      tile("Conversions", num(s.conversions)), cost("Cost per conversion", s.cpa));

    drawComparison(bySource, $("aMetric").value);
    drawTrend(rows, bySource, s);

    table("bySource", ["Source"], bySource.map(([source, list]) => ({ names: [source], source, rows: list })));
    drawReports(rows);
    /* Ordered by clicks: amounts in unknown currencies cannot be compared. */
    const campaigns = byCampaign(rows).map((c) => Object.assign(c, { total: summarize(c.rows) }))
      .sort((a, b) => b.total.clicks - a.total.clicks || b.total.impressions - a.total.impressions);
    const top = campaigns.slice(0, 20);
    $("campaignCount").textContent = `${top.length} / ${campaigns.length}`;
    table("byCampaign", ["Campaign", "Source"], top.map((c) => ({ names: [c.name, c.source], source: c.source, rows: c.rows })));
  }

  async function load() {
    /* The database answers with at most 1,000 rows at a time, so ask until nothing is left. */
    const all = [];
    for (;;) {
      const { data, error } = await db.from("ad_stats").select("*").order("day").order("id").range(all.length, all.length + 999);
      if (error) return say(error.message);
      if (!data.length) break;
      all.push(...data);
    }
    imported = all;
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
    let saved = 0;
    const done = () => remember(source, file.name, text, rows.slice(0, saved));
    while (saved < rows.length) {
      const batch = rows.slice(saved, saved + 1000).map((r) => Object.assign({ source }, r));
      const result = await db.from("ad_stats").upsert(batch, { onConflict: "user_id,source,day,campaign" });
      if (result.error) {
        if (!saved) return tell(result.error.message);
        say(result.error.message); /* some rows are in: say how many. Importing again is safe. */
        break;
      }
      saved += batch.length;
    }
    done();
    tell(`Imported ${saved} rows.`);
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
  $("aReset").onclick = () => {
    $("aPeriod").value = "30";
    $("aSource").value = "";
    $("aMetric").value = "spend";
    draw();
    $("aPeriod").focus();
  };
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
