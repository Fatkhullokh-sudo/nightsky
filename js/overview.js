/* Overview: the signed-in person's own orders and imported files on one screen. Nothing is estimated:
   a figure that cannot be worked out from those records is shown as unavailable. Browser and Node. */
(function (root) {
  "use strict";
  const DONE = ["paid", "live", "proof_sent", "completed"];

  const sum = (rows, key) => rows.reduce((total, r) => total + (Number(r[key]) || 0), 0);
  const since = (days, now) => (days ? new Date(now - days * 864e5).toISOString().slice(0, 10) : "");

  /* own: rows from paid NightSky orders. files: rows imported from ad services, or null if they could
     not be read. A value of null means "not available". Clicks and CTR come from files only, because
     NightSky orders do not count clicks. */
  function figures(own, files, days, now = Date.now()) {
    const from = since(days, now);
    const mine = own.filter((r) => r.day >= from);
    const theirs = (files || []).filter((r) => r.day >= from);
    const all = mine.concat(theirs);
    const known = (rows, key) => (files && rows.length && sum(rows, key) > 0 ? sum(rows, key) : null);
    const shownInFiles = sum(theirs, "impressions"), clicks = known(theirs, "clicks");
    return {
      spend: files && all.length ? sum(all, "spend") : null,
      impressions: known(all, "impressions"),
      clicks,
      ctr: clicks !== null && shownInFiles > 0 ? (clicks / shownInFiles) * 100 : null,
      conversions: known(all, "conversions"),
      roas: null, /* needs the money that sales brought in, which NightSky does not receive */
      rows: all,
    };
  }

  /* One entry per day with data, oldest first, at most the last 30. */
  function daily(rows) {
    const by = new Map();
    rows.forEach((r) => by.set(r.day, (by.get(r.day) || 0) + (Number(r.spend) || 0)));
    return [...by].sort((a, b) => a[0].localeCompare(b[0])).slice(-30);
  }

  function sources(rows) {
    const by = new Map();
    rows.forEach((r) => by.set(r.source, (by.get(r.source) || []).concat(r)));
    return [...by].map(([name, list]) => ({
      name, spend: sum(list, "spend"), impressions: sum(list, "impressions"),
      last: list.reduce((latest, r) => (r.day > latest ? r.day : latest), ""),
    })).sort((a, b) => b.spend - a.spend);
  }

  /* Orders that wait for this person to do something other than cancel. */
  const pending = (orders, role, actions) => orders.filter((o) => actions(o.status, role).some((a) => a !== "cancelled"));

  const activity = (orders, me) => orders
    .flatMap((o) => (o.order_events || []).map((e) => ({ order: o.id, status: e.status, at: e.at, mine: e.actor === me })))
    .sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 8);

  const api = { figures, daily, sources, pending, activity, DONE };
  if (typeof module !== "undefined") { module.exports = api; return; }

  const $ = (id) => document.getElementById(id);
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text || "" }, props);
  const num = (n) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  const money = (n) => "$" + num(n);
  let own = [], files, orders, role = "advertiser", me = null;

  /* Words that are translated sit in their own element; numbers, dates and names beside them. */
  const data = (tag, text) => { const node = el(tag, text); node.setAttribute("data-no-i18n", ""); return node; };

  function card(label, value, note, id) {
    const box = el("div", "", { className: "kpi" + (value === null ? " none" : "") });
    box.dataset.kpi = id;
    box.append(el("span", label, { className: "kpi-name" }),
      value === null ? el("b", "Not available") : data("b", value), el("small", note));
    return box;
  }

  function drawFigures() {
    if (files === undefined) return;
    const f = figures(own, files, +$("ovPeriod").value);
    const empty = files === null ? "Imported files could not be loaded." : "No data for this period.";
    const owner = role === "partner";
    const show = (v, format) => (v === null ? null : format(v));
    $("ovKpis").replaceChildren(
      card(owner ? "Order value" : "Ad cost", show(f.spend, money), f.spend === null ? empty : "Paid orders and imported files", "spend"),
      card("Impressions", show(f.impressions, num), f.impressions === null ? empty : "Views from owners and imported files", "impressions"),
      card("Clicks", show(f.clicks, num), f.clicks === null ? "No clicks in imported files." : "Imported files only", "clicks"),
      card("CTR", show(f.ctr, (v) => `${num(v)}%`), f.ctr === null ? "Needs clicks and impressions from files." : "Imported files only", "ctr"),
      card("Conversions", show(f.conversions, num), f.conversions === null ? empty : "Leads and imported conversions", "conversions"),
      card("ROAS", null, "NightSky does not receive sales revenue.", "roas"));

    const days = daily(f.rows), top = Math.max(0, ...days.map(([, v]) => v));
    $("ovTrend").replaceChildren(...(top ? days.map(([day, v]) => {
      const column = el("i", "", { title: `${day}: ${money(v)}` });
      column.style.height = `${Math.max(3, (v / top) * 100)}%`;
      return column;
    }) : [el("p", empty)]));
    $("ovTrend").setAttribute("role", "img");
    $("ovTrend").setAttribute("aria-label", "Cost per day");
    $("ovRange").textContent = top ? `${days[0][0]} - ${days[days.length - 1][0]}, max ${money(top)}` : "";

    const list = sources(f.rows);
    $("ovSources").replaceChildren(...(list.length ? list.map((s) => {
      const row = el("li");
      const name = s.name === "Other" ? el("strong", s.name) : data("strong", s.name);
      const figures_ = el("span", "", { className: "ov-row-end" });
      figures_.append(data("b", money(s.spend)), data("small", s.last));
      row.append(name, figures_);
      return row;
    }) : [el("li", empty, { className: "ov-empty" })]));
  }

  const word = (status) => el("span", status.replace(/_/g, " "), { className: "ov-status" });
  const orderName = (id) => {
    const name = el("strong");
    name.append(el("span", "Order"), data("span", ` #${id}`));
    return name;
  };

  function drawOrders() {
    if (!orders) return;
    const actions = root.Flow.actions;
    const waiting = pending(orders, role, actions);
    $("ovPending").replaceChildren(...(waiting.length ? waiting.slice(0, 5).map((o) => {
      const row = el("li");
      const left = el("span", "", { className: "ov-row-start" });
      left.append(orderName(o.id), data("small", (o.listings && o.listings.name) || ""));
      row.append(left, word(o.status));
      return row;
    }) : [el("li", "Nothing is waiting for you.", { className: "ov-empty" })]));
    $("ovPendingCount").textContent = String(waiting.length);

    const events = activity(orders, me);
    $("ovActivity").replaceChildren(...(events.length ? events.map((e) => {
      const row = el("li");
      const left = el("span", "", { className: "ov-row-start" });
      left.append(orderName(e.order), el("small", e.mine ? "By you" : "By the other side"));
      const right = el("span", "", { className: "ov-row-end" });
      right.append(word(e.status), data("small", new Date(e.at).toLocaleDateString("en-CA")));
      row.append(left, right);
      return row;
    }) : [el("li", "No order activity yet.", { className: "ov-empty" })]));
  }

  $("ovPeriod").addEventListener("change", drawFigures);

  root.Overview = Object.assign(api, {
    reset() {
      own = []; files = undefined; orders = undefined;
      ["ovKpis", "ovTrend", "ovSources", "ovPending", "ovActivity"].forEach((id) => $(id).replaceChildren());
      $("ovRange").textContent = $("ovPendingCount").textContent = "";
    },
    who(userRole, userId) { role = userRole; me = userId; },
    stats(orderRows, fileRows) { own = orderRows; files = fileRows; drawFigures(); },
    orders(list) { orders = list; drawOrders(); },
  });
})(this);
