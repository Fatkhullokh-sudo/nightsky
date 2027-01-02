/* Analytics: your NightSky orders plus files exported from ad and analytics services. Browser and Node. */
(function (root) {
  "use strict";
  const Metrics = typeof module !== "undefined" ? require("./metrics.js") : root.Metrics;
  const { NUMBERS, LABELS, kindOf, metricOf, currencyOf, tracksClicks, summarize, rowKey, fileId, withReports, byCampaign } = Metrics;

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
    const missing = NUMBERS.filter((k) => at[k] < 0); /* stored as 0, but not a real zero */
    return rows.length ? { rows, missing } : { rows, missing, error: "No dated rows found. Use dates like 2026-12-24 or 24.12.2026." };
  }

  function utmLink(page, source, medium, campaign) {
    let url;
    try { url = new URL(page); } catch (e) { return ""; }
    if (!/^https?:$/.test(url.protocol) || !source || !campaign) return "";
    Object.entries({ utm_source: source, utm_medium: medium, utm_campaign: campaign })
      .forEach(([k, v]) => v && url.searchParams.set(k, v));
    return url.href;
  }

  const api = Object.assign({ parseCSV, mapRows, utmLink }, Metrics);
  if (typeof module !== "undefined") { module.exports = api; return; }

  const $ = (id) => document.getElementById(id);
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text || "" }, props);
  const num = (n) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  const money = (n, source) => (currencyOf(source) === "USD" ? "$" : "") + num(n);
  /* The words under an amount whose currency is not known. */
  const unknown = (source) => (currencyOf(source) ? [] : [el("small", "Currency not recorded")]);
  let db = null, say = () => {}, imported = [], own = [], role = "advertiser";
  const MEMORY = "ns-imports";
  const memory = () => {
    try { const m = JSON.parse(localStorage.getItem(MEMORY)); if (m && m.rows && m.files) return m; } catch (e) { /* start again */ }
    return { files: {}, rows: {} };
  };
  function remember(source, name, text, rows, missing) {
    const m = memory(), id = fileId(text);
    m.files[id] = name;
    (m.missing ||= {})[id] = missing;
    rows.forEach((r) => (m.rows[rowKey(Object.assign({ source }, r))] = [id, r.spend]));
    try { localStorage.setItem(MEMORY, JSON.stringify(m)); } catch (e) { /* full or blocked: totals stay hidden */ }
  }

  function shown() {
    const from = Metrics.since(+$("aPeriod").value);
    const source = $("aSource").value;
    return own.concat(withReports(imported, memory())).filter((r) => Metrics.inPeriod(r, from) && (!source || r.source === source));
  }

  /* A cost cell or tile value: "-" when there is no single currency to show it in. */
  const costCell = (value, source) => {
    const td = el("td", value === null ? "Not available" : money(value, source));
    if (value !== null) td.append(...unknown(source));
    return td;
  };

  const note = (text) => el("small", text);
  /* One number of a summary, with the name of what it counts when that differs from the column. */
  const counted = (summary, source, metric) => {
    const kind = kindOf(source), value = metricOf(summary, kind, metric);
    const td = el("td", value === null ? "Not available" : num(value));
    if (value !== null && LABELS[kind][metric]) td.append(note(LABELS[kind][metric]));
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
      const cost = s.income === null ? costCell(s.spend, source) : el("td", money(s.income, source));
      if (s.income !== null) cost.append(note("Order income"));
      const per = costCell(kindOf(source) === "listing" ? s.cpl : s.cpa, source);
      if (kindOf(source) === "listing" && s.cpl !== null) per.append(note("Per lead"));
      tr.append(counted(s, source, "impressions"), counted(s, source, "clicks"),
        el("td", s.ctr === null ? "Not available" : `${num(s.ctr)}%`), cost, counted(s, source, "conversions"), per);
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
  /* Whether imported amounts of several files are the reason there is no total. */
  const severalReports = (rows) => summarize(rows).spend === null && rows.every((r) => r.source !== "NightSky") &&
    rows.some((r) => Number(r.spend) > 0);

  /* One line per source. Bars compare only advertising platforms, and never money. */
  function drawComparison(bySource, metric) {
    const items = bySource.map(([source, list]) => ({ source, kind: kindOf(source), value: metricOf(summarize(list), kindOf(source), metric) }));
    const barred = (x) => metric !== "spend" && x.kind === "ads" && x.value !== null;
    const max = Math.max(0, ...items.filter(barred).map((x) => x.value));
    $("compare").replaceChildren(...items.map((x) => {
      const li = el("li");
      const value = el("b", x.value === null ? "Not available" : metric === "spend" ? money(x.value, x.source) : num(x.value));
      if (metric === "spend" && x.value !== null) value.append(...unknown(x.source));
      if (x.value !== null && LABELS[x.kind][metric]) value.append(note(LABELS[x.kind][metric]));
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
    else if (items.some((x) => x.kind !== "ads")) notes.push("Only advertising platforms get a bar. Other sources count different things.");
    $("compareNote").replaceChildren(...notes.map((n) => el("span", n, { className: "block" })));
  }

  /* One column per calendar day, so that a day without data is not mistaken for a day of zero.
     Counts of different kinds of source are never added into one column. */
  function drawTrend(rows, bySource, s) {
    const metric = $("aMetric").value;
    const only = bySource.length === 1 ? bySource[0][0] : null;
    const kinds = new Set(rows.map((r) => kindOf(r.source)));
    const kind = kinds.has("ads") ? "ads" : kinds.size === 1 ? [...kinds][0] : null;
    const used = metric === "spend" ? rows : rows.filter((r) => kindOf(r.source) === kind);
    const name = (metric !== "spend" && kind && LABELS[kind][metric]) || NAMES[metric];
    $("trendTitle").replaceChildren(el("span", "Daily values"), ": ", el("span", name), ", ", el("span", $("aSource").value || "All sources"));
    const byDay = new Map(group(used.filter((r) => r.day !== null), "day"));
    const dates = [...byDay.keys()].sort();
    const all = [];
    for (let t = Date.parse(dates[0]); t <= Date.parse(dates[dates.length - 1]); t += 864e5) all.push(new Date(t).toISOString().slice(0, 10));
    const days = all.slice(-60).map((day) => [day, byDay.has(day) ? metricOf(summarize(byDay.get(day)), kind || "ads", metric) : undefined]);
    const amount = (v) => (metric === "spend" ? money(v, only) : num(v));
    const words = (v) => (v === undefined ? "No data" : v === null ? "Not available" : amount(v));

    let message = "";
    if (metric === "spend" && s.spend === null) {
      message = bySource.length > 1 ? "Choose one source to see costs."
        : severalReports(rows) ? "Costs from different reports are not added. See Cost by report."
        : "This metric is not available for this source.";
    } else if (metric !== "spend" && !kind) message = "Choose one source to see this metric.";
    else if (used.length && !dates.length) message = "Payment date not recorded.";
    else if (days.every(([, v]) => v === null || v === undefined)) message = "This metric is not available for this source.";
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
    $("trendCurrency").textContent = message ? "" : metric === "spend" ? (currencyOf(only) ? "" : "Currency not recorded")
      : used.length < rows.length ? "Advertising platforms only." : "";
    $("trendLegend").hidden = $("trendData").hidden = !!message;
    const head = el("tr");
    head.append(el("th", "Day"), el("th", name));
    $("trendTable").replaceChildren(head, ...(message ? [] : days.map(([day, v]) => {
      const tr = el("tr");
      tr.append(el("td", day), el("td", words(v)));
      return tr;
    })));
  }

  /* What NightSky amounts mean. An order marked as paid was not checked against a payment. */
  function drawOrderNote(rows) {
    const notes = [];
    if (rows.some((r) => r.source === "NightSky")) {
      notes.push(role === "partner" ? "NightSky amounts are order income before the 5% fee." : "NightSky amounts exclude the 5% fee.",
        "An order marked as paid is not a confirmed payment.");
    }
    if (own.some((r) => r.day === null)) notes.push("Some orders have no payment date. They appear only under All time.");
    $("orderNote").replaceChildren(...notes.map((n) => el("span", n, { className: "block" })));
  }

  function draw() {
    const rows = shown();
    drawOrderNote(rows);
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

    /* One money tile per source, so that NightSky dollars and imported amounts are never added up. */
    const several = () => note("Costs from different reports are not added. See Cost by report.");
    const costs = bySource.map(([source, list]) => {
      const t = summarize(list);
      if (t.income !== null) return tile("Order income", money(t.income, source), note(source));
      return tile("Cost", show(t.spend, (v) => money(v, source)), note(source),
        ...(t.spend !== null ? unknown(source) : severalReports(list) ? [several()] : []));
    });
    const why = () => (bySource.length > 1 ? [note("Choose one source to see costs.")] : severalReports(rows) ? [several()] : []);
    const cost = (label, v) => tile(label, show(v, (x) => money(x, only)), ...(v !== null ? unknown(only) : why()));
    const count = (label, v) => tile(label, show(v, num));
    const skipped = s.ctr !== null && rows.some((r) => !tracksClicks(r.source));
    /* Web and NightSky numbers get their own tiles, shown only when there are any. */
    const others = [["Page views", s.pageViews], ["Visits", s.visits], ["Analytics events", s.events],
      ["Listing views", s.listingViews], ["Leads", s.leads]].filter(([, v]) => v !== null).map(([label, v]) => count(label, v));
    $("kpis").replaceChildren(
      count("Impressions", s.impressions), count("Clicks", s.clicks),
      tile("CTR", show(s.ctr, (v) => `${num(v)}%`), ...(skipped ? [note("Excludes sources without click tracking.")] : [])),
      ...costs,
      cost("Cost per click", s.cpc), cost("Cost per 1,000 impressions", s.cpm),
      count("Conversions", s.conversions), cost("Cost per conversion", s.cpa),
      ...others, ...(s.cpl === null ? [] : [cost("Cost per lead", s.cpl)]));

    drawComparison(bySource, $("aMetric").value);
    drawTrend(rows, bySource, s);

    table("bySource", ["Source"], bySource.map(([source, list]) => ({ names: [source], source, rows: list })));
    drawReports(rows);
    /* Ordered by clicks: amounts in unknown currencies cannot be compared. */
    const rank = (v) => v ?? -1;
    const campaigns = byCampaign(rows).map((c) => Object.assign(c, { total: summarize(c.rows) }))
      .sort((a, b) => rank(b.total.clicks) - rank(a.total.clicks) || rank(b.total.impressions) - rank(a.total.impressions));
    const top = campaigns.slice(0, 20);
    $("campaignCount").textContent = `${top.length} / ${campaigns.length}`;
    table("byCampaign", ["Campaign", "Source"], top.map((c) => ({ names: [c.name, c.source], source: c.source, rows: c.rows })));
  }

  async function load() {
    const { data, error } = await Metrics.loadAll(() => db.from("ad_stats").select("*").order("day").order("id"));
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
    const { rows, error, missing } = mapRows(parseCSV(text));
    if (error) return tell(error);
    const source = $("csvSource").value;
    let saved = 0;
    const done = () => remember(source, file.name, text, rows.slice(0, saved), missing);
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
    async start(client, tell, userRole) { db = client; say = tell; role = userRole; imported = []; own = []; await load(); },
    /* NightSky results of this person's orders. */
    orders(list) {
      own = Metrics.orderRows(list, role);
      draw();
    },
  });
})(this);
