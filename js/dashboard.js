/* The Overview page. Practice numbers and your own numbers are never added together. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text ?? "" }, props);
  const D = OverviewData;
  const num = (n) => (n === null ? "—" : n.toLocaleString("en-US", { maximumFractionDigits: n >= 100 ? 0 : 2 }));
  const pct = (n) => (n === null ? "—" : `${n.toFixed(2)}%`);
  const usd = (n) => (n === null ? "—" : "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const statusName = (s) => s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

  let source = "practice";
  const account = { user: null, stats: [], orders: [], loading: false, error: "" };
  let db = null;

  let state = PracticeStore.load();

  const simulated = () => source === "practice";
  const money = (n, currency) => (simulated() ? usd(n) : Money.imported(n, currency));
  const rows = () => (simulated() ? D.practiceRows(state, Ads.PLATFORMS) : Money.filter($("currency"), D.importedRows(account.stats)));
  const days = () => D.period(rows(), simulated() ? state.day : new Date().toISOString().slice(0, 10), +$("range").value);
  const dayLabel = (d) => (typeof d === "number" ? `Day ${d}` : new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }));
  const waiting = () => account.orders.filter((o) => o.status === "in_review");

  const empty = (title, text, label, href) => {
    const box = el("div", "", { className: "empty" });
    box.append(el("strong", title), el("span", text));
    if (href) box.append(el("a", label, { className: "btn small", href }));
    return box;
  };
  const noData = () => {
    if (simulated()) return empty("No results yet", "Run a practice day to see numbers.", "Open campaigns", "campaigns.html");
    if (!account.user) return empty("Log in to see your data", "Imported statistics belong to your account.", "Log in", "live.html#login");
    return empty("No data for this period", "Export a CSV from your ad platform and import it.", "Import data", "live.html#statistics");
  };

  function savePractice(message) {
    PracticeStore.save(state);
    draw();
    toast(message);
  }
  let toastTimer;
  function toast(message) {
    $("toast").textContent = message;
    $("toast").hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ($("toast").hidden = true), 3000);
  }

  function drawKpis(list, dayList) {
    if (account.loading && !simulated()) {
      return $("kpis").replaceChildren(...Array.from({ length: 6 }, () => {
        const box = el("div", "", { className: "kpi" });
        box.append(el("i", "", { className: "skeleton" }));
        return box;
      }));
    }
    const t = D.totals(list);
    const all = rows();
    const has = list.length > 0;
    $("kpis").replaceChildren(...[
      ["Total spend", t.currency === null ? "—" : money(t.spend, t.currency), "spend", 0], ["Impressions", num(t.impressions), "impressions", 1], ["Clicks", num(t.clicks), "clicks", 1],
      ["CTR", pct(t.ctr), "ctr", 1], ["CPC", money(t.cpc, t.currency), "cpc", -1], ["Conversions", num(t.conversions), "conversions", 1],
    ].map(([label, value, key, good]) => {
      const box = el("div", "", { className: "kpi" });
      const c = D.change(all, dayList, key);
      const flat = c !== null && Math.abs(c) < 0.05;
      const note = el("small", c === null ? (has ? "No earlier period" : "No data") : flat ? "No change" : `${c >= 0 ? "▲" : "▼"} ${Math.abs(c).toFixed(1)}% vs before`);
      if (t.currency === null && (key === "spend" || key === "cpc")) {
        note.textContent = key === "spend" ? Money.breakdown(D.moneyParts(list)) : "Currencies differ";
      }
      if (c !== null && good && !flat) note.className = c * good >= 0 ? "up" : "down";
      box.append(el("span", label), el("b", has ? value : "—", { title: has ? value : "" }), note);
      return box;
    }));
  }

  function drawTrend(list, dayList) {
    if (!list.length) return $("trend").replaceChildren(noData());
    const metric = document.querySelector("#metric [aria-pressed=true]").value;
    if (metric === "spend" && D.totals(list).spend === null) return $("trend").replaceChildren(empty("Currencies can't be added", "Choose one currency above."));
    const by = new Map(D.group(list, "day"));
    TrendChart.draw($("trend"), { labels: dayList.map(dayLabel), values: dayList.map((d) => D.totals(by.get(d) || [])[metric]),
      format: metric === "spend" ? (n) => money(n, D.totals(list).currency) : num, tick: num, name: metric });
  }

  function drawByPlatform(list) {
    if (!list.length) return $("platforms").replaceChildren(noData());
    const all = D.totals(list);
    if (all.spend === null) return $("platforms").replaceChildren(empty("Currencies can't be added", Money.breakdown(D.moneyParts(list))));
    const data = D.group(list, "channel").map(([name, l]) => [name, D.totals(l).spend]).sort((a, b) => b[1] - a[1]);
    const sum = data.reduce((s, [, v]) => s + v, 0);
    const ul = el("ul", "", { className: "bars" });
    ul.append(...data.map(([name, value]) => {
      const li = el("li");
      const track = el("i");
      track.append(el("span"));
      track.firstChild.style.width = `${data[0][1] ? (value / data[0][1]) * 100 : 0}%`;
      li.append(el("span", name), el("b", `${money(value, all.currency)}  ·  ${sum ? Math.round((value / sum) * 100) : 0}%`), track);
      return li;
    }));
    $("platforms").replaceChildren(ul);
  }

  function setRunning(campaign, on) {
    campaign.ads.forEach((a) => { if (!on || state.connected.includes(a.platform)) a.on = on; });
    savePractice(on ? `Resumed "${campaign.name}" (practice).` : `Paused "${campaign.name}" (practice).`);
  }

  function campaignRows(list) {
    const inPeriod = new Map(D.group(list, simulated() ? "campaignId" : "campaignKey"));
    if (!simulated()) {
      const found = [...inPeriod.values()].map((l) => ({ name: l[0].externalId ? `${l[0].campaign} · ID ${l[0].externalId}` : l[0].campaign,
        platforms: [l[0].channel], platform: l[0].channel, status: ["Imported", "info"], budget: null, t: D.totals(l) }));
      return D.arrange(found, { sort: "spend" }); /* ranked within each currency, never across */
    }
    return state.campaigns.map((c) => {
      const running = D.campaignState(c, state.connected).status === "Active";
      return { campaign: c, name: c.name, platform: c.ads.map((a) => Ads.PLATFORMS[a.platform].name.replace(/ (Ads|Direct|placements)$/, "")).join(", "),
        status: running ? ["Active", "ok"] : ["Paused", ""], budget: c.ads.reduce((s, a) => s + a.budget, 0), t: D.totals(inPeriod.get(c.id) || []) };
    });
  }

  function drawTable(list) {
    const data = campaignRows(list);
    if (!data.length) return $("campaigns").replaceChildren(noData());
    const table = el("table");
    const head = el("tr");
    ["Campaign", "Platform", "Status", "Budget / day", "Spend", "Impressions", "Clicks", "CTR", "Actions"].forEach((h) => head.append(el("th", h, { scope: "col" })));
    const thead = el("thead");
    thead.append(head);
    const body = el("tbody");
    body.append(...data.slice(0, 5).map((r) => {
      const tr = el("tr");
      const status = el("td");
      status.append(el("span", r.status[0], { className: `badge ${r.status[1]}` }));
      const actions = el("td");
      if (r.campaign) {
        const on = r.status[0] === "Active";
        const toggle = el("button", on ? "Pause" : "Resume", { type: "button", className: "btn small", onclick: () => setRunning(r.campaign, !on) });
        toggle.setAttribute("aria-label", `${on ? "Pause" : "Resume"} ${r.name}`);
        actions.append(toggle);
      }
      actions.append(el("a", "Open", { className: "btn small quiet", href: r.campaign ? "campaigns.html#campaigns" : "live.html#statistics" }));
      tr.append(el("td", r.name), el("td", r.platform), status, el("td", r.budget === null ? "—" : usd(r.budget)), el("td", money(r.t.spend, r.t.currency)),
        el("td", num(r.t.impressions)), el("td", num(r.t.clicks)), el("td", pct(r.t.ctr)), actions);
      return tr;
    }));
    table.append(thead, body);
    const wrap = el("div", "", { className: "table-wrap", tabIndex: 0 });
    wrap.setAttribute("aria-label", "Recent campaigns table");
    wrap.append(table);
    $("campaigns").replaceChildren(wrap);
  }

  const listOf = (items) => {
    const ul = el("ul", "", { className: "rows" });
    ul.append(...items.map(([title, note, extra]) => {
      const li = el("li");
      const text = el("div", title);
      if (note) text.append(el("small", note));
      li.append(text);
      if (extra) li.append(extra);
      return li;
    }));
    return ul;
  };

  function drawBottom() {
    /* Nothing here is a real platform connection, and the labels say so. */
    $("connected").replaceChildren(listOf(Object.entries(Ads.PLATFORMS).filter(([id]) => id !== "nightsky").map(([id, p]) => {
      const on = state.connected.includes(id);
      return [p.name, on ? "Simulator only, no real account" : "", el("span", on ? "Practice" : "Not connected", { className: on ? "badge info" : "badge" })];
    })));

    if (!account.user) $("approvals").replaceChildren(empty("Log in to see approvals", "Orders waiting for review appear here.", "Log in", "live.html#login"));
    else if (!waiting().length) $("approvals").replaceChildren(empty("Nothing waiting", "No orders are in review.", "View orders", "live.html#orders"));
    else {
      $("approvals").replaceChildren(listOf(waiting().slice(0, 5).map((o) => [o.listings?.name || "Placement", `${usd(Number(o.cost))} order`,
        el("a", "Review", { className: "btn small", href: "live.html#orders" })])));
    }

    let recent;
    if (simulated()) {
      recent = D.group(D.practiceRows(state, Ads.PLATFORMS), "day").sort((a, b) => b[0] - a[0]).slice(0, 5).map(([day, l]) => {
        const t = D.totals(l);
        return [`Practice day ${day} ran`, `${usd(t.spend)} simulated spend, ${num(t.clicks)} clicks`];
      });
    } else {
      recent = account.orders.flatMap((o) => (o.order_events || []).map((e) => ({ ...e, name: o.listings?.name || "Placement" })))
        .sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5)
        .map((e) => [`${e.name}: ${statusName(e.status)}`, new Date(e.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })]);
    }
    $("activity").replaceChildren(recent.length ? listOf(recent) : empty("No activity yet", simulated() ? "Practice days appear here." : "Order changes appear here."));
  }

  function notices() {
    const list = [];
    if (waiting().length) list.push([`${waiting().length} order(s) waiting for review`, "live.html#orders"]);
    const s = simulated() && Ads.suggest(state.campaigns);
    if (s) list.push([`Budget suggestion for ${s.name}`, "campaigns.html#suggestion"]);
    return list;
  }

  /* The one thing most worth doing next, from a fixed rule. */
  function drawAttention() {
    const s = simulated() && Ads.suggest(state.campaigns);
    let text = "", label = "", href = "";
    if (waiting().length) [text, label, href] = [`${waiting().length} order(s) are waiting for review.`, "Review", "live.html#orders"];
    else if (s) {
      [text, label, href] = [`Next step: in "${s.name}", move $${s.amount} a day from ${Ads.PLATFORMS[s.from].name} to ${Ads.PLATFORMS[s.to].name}. Cost per conversion is ${usd(s.fromCpa)} against ${usd(s.toCpa)} (simulated, rule-based).`, "Review suggestion", "campaigns.html#suggestion"];
    }
    $("attention").hidden = !text;
    $("attentionText").textContent = text;
    $("attentionLink").textContent = label;
    $("attentionLink").href = href || "#";
  }

  function draw() {
    const dayList = days();
    const wanted = new Set(dayList);
    const list = rows().filter((r) => wanted.has(r.day));
    $("sourceNote").textContent = simulated() ? "Simulated numbers for practice. No money is spent." : "Files you imported. (unknown) means the file gave no currency.";
    if (simulated()) $("currency").hidden = true;
    $("error").hidden = !account.error;
    $("errorText").textContent = account.error;
    drawAttention();
    drawKpis(list, dayList);
    drawTrend(list, dayList);
    drawByPlatform(list);
    drawTable(list);
    drawBottom();
    shell.refresh();
  }

  const shell = Shell.init({
    title: "Overview", group: "Workspace", notices,
    search: () => (simulated() ? state.campaigns.map((c) => c.name) : [...new Set(D.importedRows(account.stats).map((r) => r.campaign))])
      .map((name) => [name, simulated() ? "campaigns.html#campaigns" : "live.html#statistics"]),
  });

  async function loadAccount() {
    if (!db) return;
    account.loading = true;
    account.error = "";
    draw();
    try {
      const { data } = await db.auth.getSession();
      account.user = data.session ? data.session.user : null;
      account.stats = []; account.orders = [];
      shell.setUser(account.user && { email: account.user.email }, async () => {
        await db.auth.signOut();
        await loadAccount();
        toast("Logged out.");
      });
      if (account.user) {
        const [stats, orders] = await Promise.all([
          db.from("ad_stats").select("*").order("day", { ascending: false }).limit(5000),
          db.from("orders").select("id, status, cost, listings(name), order_events(status, at)").order("id", { ascending: false }).limit(200),
        ]);
        if (stats.error || orders.error) throw new Error("failed");
        account.stats = stats.data;
        account.orders = orders.data;
      }
    } catch (e) {
      account.error = "Your account data could not be loaded. Check your connection and press Refresh.";
    }
    account.loading = false;
    draw();
  }

  const press = (group, button) => {
    group.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
    draw();
  };
  $("source").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    source = b.value;
    press($("source"), b);
  };
  $("metric").onclick = (e) => { const b = e.target.closest("button"); if (b) press($("metric"), b); };
  $("range").onchange = $("currency").onchange = draw;
  $("refresh").onclick = async () => {
    $("refresh").disabled = true;
    state = PracticeStore.load();
    await loadAccount();
    draw();
    $("refresh").disabled = false;
    if (!account.error) toast("Numbers refreshed.");
  };
  document.querySelectorAll("[data-icon]").forEach((n) => n.prepend(Icons.icon(n.dataset.icon)));
  let width = innerWidth;
  addEventListener("resize", () => { if (innerWidth !== width) { width = innerWidth; draw(); } });
  addEventListener("storage", (e) => { if (e.key === "ns-ads") { state = PracticeStore.load(); draw(); } });

  draw();
  const config = window.NIGHTSKY_CONFIG;
  if (window.supabase && config?.url && config.key?.startsWith("sb_publishable_")) {
    db = window.supabase.createClient(config.url, config.key);
    loadAccount();
  }
})();
