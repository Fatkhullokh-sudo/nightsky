/* The analytics workspace. Every row says whether it is simulated or imported. Browser and Node. */
(function (root) {
  "use strict";
  const node = typeof module !== "undefined";
  const { summarize, parseCSV, mapRows } = node ? require("./reports.js") : root.Analytics;

  const iso = (date) => date.toISOString().slice(0, 10);
  /* Practice days are numbered; the latest one is shown as today. */
  function practiceRows(state, platforms, today = new Date()) {
    const rows = [];
    state.campaigns.forEach((c) => c.ads.forEach((a) => a.days.forEach((d) => rows.push({
      day: iso(new Date(today.getTime() - (state.day - d.day) * 864e5)), channel: platforms[a.platform].name, campaign: c.name,
      impressions: d.views, clicks: d.clicks, spend: d.spend, conversions: d.conversions, data: "Simulated",
    }))));
    return rows;
  }
  function filter(rows, { from = "", to = "", channel = "", campaign = "", data = "" } = {}) {
    return rows.filter((r) => (!from || r.day >= from) && (!to || r.day <= to) && (!channel || r.channel === channel)
      && (!campaign || r.campaign === campaign) && (!data || r.data === data));
  }
  /* ROAS only counts the cost of rows that also report revenue. */
  function kpis(rows) {
    const t = summarize(rows);
    const paid = rows.filter((r) => typeof r.revenue === "number");
    const cost = paid.reduce((s, r) => s + r.spend, 0);
    return { ...t, revenue: paid.length ? paid.reduce((s, r) => s + r.revenue, 0) : null,
      roas: cost > 0 ? paid.reduce((s, r) => s + r.revenue, 0) / cost : null };
  }
  const COLUMNS = ["day", "data", "channel", "campaign", "impressions", "clicks", "spend", "conversions", "revenue"];
  /* A leading = + - @ would run as a formula in a spreadsheet. */
  const cell = (v) => {
    let s = String(v ?? "");
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const toCSV = (rows) => [COLUMNS.join(",")].concat(rows.map((r) => COLUMNS.map((k) => cell(r[k])).join(","))).join("\n");
  const group = (rows, key) => {
    const by = new Map();
    rows.forEach((r) => by.set(r[key], (by.get(r[key]) || []).concat(r)));
    return [...by];
  };

  const api = { practiceRows, filter, kpis, toCSV, group };
  if (node) { module.exports = api; return; }

  const $ = (id) => document.getElementById(id);
  if (!$("iTable")) return;
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text ?? "" }, props);
  const own = (n) => { n.setAttribute("data-no-i18n", ""); return n; };
  const num = (n) => (n === null ? "—" : n.toLocaleString("en-US", { maximumFractionDigits: 2 }));
  const money = (n) => (n === null ? "—" : "$" + num(n));
  const METRICS = { spend: ["Spend", money], impressions: ["Impressions", num], clicks: ["Clicks", num], conversions: ["Conversions", num] };
  const key = Workspace.key("ns-imports");
  let account = [];
  const imported = () => { try { const v = JSON.parse(localStorage.getItem(key)); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  const all = () => practiceRows(Ads.load(), Ads.PLATFORMS).concat(imported(), account);

  function options(select, values) {
    const keep = select.value;
    select.replaceChildren(el("option", "All", { value: "" }), ...values.map((v) => own(el("option", v, { value: v }))));
    select.value = values.includes(keep) ? keep : "";
  }
  const filters = () => ({ from: $("iFrom").value, to: $("iTo").value, channel: $("iChannel").value, campaign: $("iCampaign").value, data: $("iData").value });

  function table(body, label, groups) {
    const head = el("tr");
    [label, "Spend", "Impressions", "Clicks", "CTR", "CPC", "Conversions", "CPA", "ROAS"].forEach((h) => head.append(el("th", h, { scope: "col" })));
    body.replaceChildren(head, ...groups.map(([name, list]) => {
      const k = kpis(list);
      const tr = el("tr");
      tr.append(own(el("th", name || "—", { scope: "row" })), ...[money(k.spend), num(k.impressions), num(k.clicks), k.ctr === null ? "—" : `${num(k.ctr)}%`,
        money(k.cpc), num(k.conversions), money(k.cpa), k.roas === null ? "—" : `${num(k.roas)}×`].map((v) => el("td", v)));
      return tr;
    }));
  }

  function draw() {
    const rows = all();
    options($("iChannel"), [...new Set(rows.map((r) => r.channel))].sort());
    options($("iCampaign"), [...new Set(rows.map((r) => r.campaign).filter(Boolean))].sort());
    const shown = filter(rows, filters());
    const k = kpis(shown);
    $("iKpis").replaceChildren(...[["Spend", money(k.spend)], ["Impressions", num(k.impressions)], ["Clicks", num(k.clicks)],
      ["CTR", k.ctr === null ? "—" : `${num(k.ctr)}%`], ["CPC", money(k.cpc)], ["Conversions", num(k.conversions)], ["CPA", money(k.cpa)],
      ["ROAS", k.roas === null ? "—" : `${num(k.roas)}×`]].map(([label, value]) => {
      const li = el("li");
      li.append(el("span", label), el("b", value));
      return li;
    }));
    const kinds = [...new Set(shown.map((r) => r.data))];
    $("iKind").replaceChildren(...(kinds.length ? kinds.map((d) => el("span", d, { className: "tag" })) : [el("span", "No data for these filters.")]));
    const [name, format] = METRICS[$("iMetric").value];
    const days = group(shown, "day").sort((a, b) => a[0].localeCompare(b[0])).slice(-60).map(([day, list]) => [day, summarize(list)[$("iMetric").value]]);
    const top = Math.max(0, ...days.map((d) => d[1]));
    $("iTrend").replaceChildren(...days.map(([day, v]) => el("i", "", { title: `${day}: ${format(v)}`, style: `height:${top ? Math.max(2, (v / top) * 100) : 0}%` })));
    /* The same chart in words and as a table, for people who cannot see the bars. */
    $("iSummary").replaceChildren(...(days.length ? [el("span", name), `, ${days[0][0]} – ${days[days.length - 1][0]}. `, el("span", "Highest day"), `: ${format(top)}.`]
      : [el("span", "No data for these filters.")]));
    $("iDaily").replaceChildren(...days.map(([day, v]) => {
      const tr = el("tr");
      tr.append(el("th", day, { scope: "row" }), el("td", format(v)));
      return tr;
    }));
    table($("iTable"), "Channel", group(shown, "channel"));
    table($("iByCampaign"), "Campaign", group(shown, "campaign"));
  }

  ["iFrom", "iTo", "iChannel", "iCampaign", "iData", "iMetric"].forEach((id) => ($(id).onchange = draw));
  $("iExport").onclick = () => {
    const a = el("a", "", { href: URL.createObjectURL(new Blob([toCSV(filter(all(), filters()))], { type: "text/csv" })), download: "nightsky-report.csv" });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $("iImport").onclick = async () => {
    const file = $("iFile").files[0];
    const say = (t) => ($("iMsg").textContent = t);
    if (!file) return say("Choose a file first.");
    if (file.size > 1e6) return say("The file is too large. Export a shorter period.");
    const { rows, error } = mapRows(parseCSV(await file.text()));
    if (error) return say(error);
    const source = $("iSource").value;
    const next = imported().filter((r) => r.channel !== source).concat(rows.slice(0, 3000).map((r) => ({ ...r, channel: source, data: "Imported" })));
    try { localStorage.setItem(key, JSON.stringify(next)); } catch (e) { return say("Browser storage is full or blocked."); }
    say("Imported.");
    draw();
  };
  $("iClear").onclick = async () => {
    if (!(await UI.confirm("Delete the imported files from this workspace?", Workspace.current().name, "Delete"))) return;
    try { localStorage.removeItem(key); } catch (e) { /* storage blocked */ }
    draw();
  };
  draw();

  /* Signed-in people also see the reports they imported into their account. */
  const { url, key: publicKey } = root.NIGHTSKY_CONFIG || {};
  if (root.supabase && url) {
    const db = root.supabase.createClient(url, publicKey);
    db.auth.getSession().then(async ({ data }) => {
      if (!data.session) return;
      const result = await db.from("ad_stats").select("*").order("day").limit(3000);
      account = (result.data || []).map((r) => ({ day: r.day, channel: r.source, campaign: r.campaign, impressions: +r.impressions,
        clicks: +r.clicks, spend: +r.spend, conversions: +r.conversions, data: "Imported" }));
      draw();
    }).catch(() => {});
  }
})(this);
