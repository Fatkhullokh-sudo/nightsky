/* The campaign manager screen. Everything is kept in this browser. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text ?? "" }, props);
  const own = (node) => { node.setAttribute("data-no-i18n", ""); return node; };
  const money = (n) => (n === null ? "-" : "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const count = (n) => n.toLocaleString("en-US");
  const rate = (n) => (n === null ? "-" : n.toFixed(2) + "%");
  const nameOf = (id) => Ads.PLATFORMS[id].name;

  let state = Ads.load();
  function save() {
    state = Ads.normalize(state);
    Ads.store(state);
    draw();
  }
  const accountName = (id) => state.accounts.find((a) => a.id === id)?.name || "";

  const button = (label, onclick, className) => el("button", label, { type: "button", onclick, className: className || "" });
  const allAds = () => state.campaigns.flatMap((c) => c.ads);
  const setAds = (match, on) => state.campaigns.forEach((c) => c.ads.forEach((a) => { if (match(c, a)) a.on = on; }));

  function drawConnections() {
    $("connections").replaceChildren(...Object.entries(Ads.PLATFORMS).map(([id, p]) => {
      const mine = state.accounts.filter((a) => a.platform === id && a.active);
      const li = el("li", "", { className: mine.length ? "linked" : "" });
      li.append(own(el("b", p.name)), el("span", mine.length ? "Practice account ready" : "No account", { className: "soft" }),
        own(el("span", mine.map((a) => a.name).join(", "), { className: "soft" })));
      return li;
    }));
    /* Keep what the person already chose. */
    const before = new Map([...$("choices").querySelectorAll("label")].map((l) => [l.dataset.platform, {
      on: l.querySelector("input").checked, account: l.querySelector("select")?.value }]));
    $("choices").replaceChildren(...state.connected.map((id) => {
      const label = el("label", "", { className: "check" });
      label.dataset.platform = id;
      label.append(el("input", "", { type: "checkbox", value: id, checked: before.get(id)?.on ?? true }), own(el("span", nameOf(id))));
      const accounts = state.accounts.filter((a) => a.platform === id && a.active);
      if (accounts.length > 1) {
        const pick = own(el("select"));
        pick.setAttribute("aria-label", `${nameOf(id)} account`);
        pick.append(...accounts.map((a) => el("option", a.name, { value: a.id })));
        if (before.get(id)?.account) pick.value = before.get(id).account;
        label.append(pick);
      }
      return label;
    }));
  }

  function drawTotals() {
    const t = Ads.totals(allAds().flatMap((a) => a.days));
    $("totals").replaceChildren(...[["Spent", money(t.spend)], ["Views", count(t.views)], ["Clicks", count(t.clicks)],
      ["Click rate", rate(t.ctr)], ["Cost per click", money(t.cpc)], ["Conversions", count(t.conversions)], ["Cost per conversion", money(t.cpa)]]
      .map(([label, value]) => {
        const li = el("li");
        li.append(el("span", label), el("b", value));
        return li;
      }));
    $("dayNo").textContent = String(state.day);
  }

  /* One series of daily columns. Hover or focus shows the day and value. */
  function columns(box, key, format) {
    const days = [];
    for (let d = Math.max(1, state.day - 13); d <= state.day; d++) {
      days.push({ day: d, value: Ads.totals(allAds().flatMap((a) => a.days.filter((x) => x.day === d)))[key] });
    }
    const top = Math.max(1, ...days.map((d) => d.value));
    const plot = el("div", "", { className: "plot" });
    const read = el("p", "", { className: "soft read" });
    const show = (d) => read.replaceChildren(el("span", "Day"), ` ${d.day}: ${format(d.value)}`);
    plot.append(...days.map((d) => {
      const col = button("", () => show(d), "col");
      col.setAttribute("aria-label", `Day ${d.day}: ${format(d.value)}`);
      col.onpointerenter = col.onfocus = () => show(d);
      col.append(el("i", "", { style: `height:${(d.value / top) * 100}%` }), el("small", d.day));
      return col;
    }));
    if (days.length) show(days[days.length - 1]);
    box.querySelector(".peak").textContent = `${format(top === 1 && !days.some((d) => d.value) ? 0 : top)}`;
    box.querySelector(".body").replaceChildren(plot, read);
  }

  function drawCompare() {
    const rows = state.connected.map((id) => ({ id, t: Ads.totals(allAds().filter((a) => a.platform === id).flatMap((a) => a.days)) }))
      .filter((r) => r.t.cpa !== null).sort((a, b) => a.t.cpa - b.t.cpa);
    const top = Math.max(...rows.map((r) => r.t.cpa), 0);
    $("compare").replaceChildren(...(rows.length ? rows.map((r) => {
      const li = el("li");
      const track = el("span", "", { className: "track" });
      track.append(el("i", "", { style: `width:${(r.t.cpa / top) * 100}%` }));
      li.append(own(el("span", nameOf(r.id))), track, el("b", money(r.t.cpa)));
      return li;
    }) : [el("li", "No conversions yet. Run a few days.")]));
  }

  function drawSuggestion() {
    const s = Ads.suggest(state.campaigns);
    $("suggestion").hidden = !s;
    if (!s) return;
    const text = el("p");
    text.append(own(el("b", `${s.name}: `)), el("span", "Move daily budget"), ` $${s.amount} · `,
      own(el("span", `${nameOf(s.from)} (${money(s.fromCpa)}) → ${nameOf(s.to)} (${money(s.toCpa)})`)));
    $("suggestion").replaceChildren(el("h2", "Suggestion"), text,
      el("p", "A simple rule compares cost per conversion. It is not AI, and nothing changes until you press the button.", { className: "soft" }),
      button("Apply", async () => {
        const change = `${s.name}: $${s.amount}/day, ${nameOf(s.from)} → ${nameOf(s.to)}`;
        if (!(await UI.confirm("Change the budget?", change, "Change budget"))) return;
        state.campaigns = Ads.apply(state.campaigns, s);
        save();
      }, "primary"));
  }

  function drawCampaigns() {
    $("campaigns").replaceChildren(...(state.campaigns.length ? state.campaigns.map((c) => {
      const box = el("article", "", { className: "campaign" });
      const running = c.ads.some((a) => a.on);
      const head = el("div", "", { className: "head" });
      head.append(own(el("h3", c.name)), el("span", running ? "Running" : "Paused", { className: running ? "state on" : "state" }),
        button(running ? "Pause" : "Resume", () => {
          setAds((x, a) => x.id === c.id && state.connected.includes(a.platform), !running);
          save();
        }),
        button("Delete", async () => {
          if (!(await UI.confirm("Delete this practice campaign?", c.name, "Delete"))) return;
          state.campaigns = state.campaigns.filter((x) => x.id !== c.id);
          save();
        }, "link"));
      const table = el("table");
      const row = (cells, tag = "td") => {
        const tr = el("tr");
        tr.append(...cells.map((v) => {
          const cell = el(tag);
          cell.append(v);
          return cell;
        }));
        return tr;
      };
      table.append(row(["Platform", "Per day", "Spent", "Clicks", "Click rate", "Conversions", "Cost per conversion", "Running"], "th"));
      c.ads.forEach((a) => {
        const t = Ads.totals(a.days);
        const on = el("input", "", { type: "checkbox", checked: a.on, disabled: !state.connected.includes(a.platform) });
        on.setAttribute("aria-label", `${nameOf(a.platform)} running`);
        on.onchange = () => { a.on = on.checked; save(); };
        const who = own(el("span", nameOf(a.platform)));
        who.append(el("small", accountName(a.account), { className: "acct" }));
        table.append(row([who, `$${a.budget}`, money(t.spend), count(t.clicks), rate(t.ctr), count(t.conversions), money(t.cpa), on]));
      });
      const scroll = el("div", "", { className: "scroll" });
      scroll.append(table);
      box.append(head, scroll);
      return box;
    }) : [el("p", "No campaigns yet. Create one above.")]));
  }

  function draw() {
    drawConnections();
    drawTotals();
    columns($("spendChart"), "spend", money);
    columns($("clickChart"), "clicks", count);
    drawCompare();
    drawSuggestion();
    drawCampaigns();
  }

  $("newCampaign").onsubmit = async (e) => {
    e.preventDefault();
    const platforms = [...$("choices").querySelectorAll("input:checked")].map((i) => i.value);
    const made = Ads.create(state.next, $("cName").value, +$("cBudget").value, platforms);
    $("formError").hidden = !!made;
    if (!made) return;
    const summary = `${made.name}: $${made.ads.reduce((n, a) => n + a.budget, 0)}/day, ${made.ads.map((a) => nameOf(a.platform)).join(", ")}`;
    if (!(await UI.confirm("Launch this practice campaign?", summary, "Launch"))) return;
    made.ads.forEach((a) => (a.account = $("choices").querySelector(`[data-platform="${a.platform}"] select`)?.value || ""));
    state.next += 1;
    state.campaigns.unshift(made);
    $("cName").value = "";
    save();
  };
  const run = (days) => {
    for (let i = 0; i < days; i++) {
      state.day += 1;
      state.campaigns = Ads.runDay(state.campaigns, state.day);
    }
    save();
  };
  $("run1").onclick = () => run(1);
  $("run7").onclick = () => run(7);
  $("pauseAll").onclick = () => { setAds(() => true, false); save(); };
  $("resumeAll").onclick = () => { setAds((c, a) => state.connected.includes(a.platform), true); save(); };
  $("resetDemo").onclick = async () => {
    if (!(await UI.confirm("Replace your practice campaigns with the sample?", Workspace.current().name, "Reset"))) return;
    state = Ads.sample();
    $("choices").replaceChildren();
    save();
  };

  /* An AI, if connected, reads the same numbers the screen shows. Without one, a fixed rule answers. */
  const out = $("aiOut");
  function reply(text, fromAi) {
    out.hidden = false;
    out.replaceChildren(fromAi ? own(el("span", text)) : el("span", text));
  }
  function demo() {
    const t = Ads.totals(allAds().flatMap((a) => a.days));
    const s = Ads.suggest(state.campaigns);
    out.hidden = false;
    out.replaceChildren(el("b", "Demo answer from fixed rules, not AI."), " ", el("span", "Spent"), ` ${money(t.spend)}. `,
      el("span", "Cost per conversion"), ` ${money(t.cpa)}. `,
      s ? own(el("span", `${s.name}: $${s.amount}, ${nameOf(s.from)} → ${nameOf(s.to)}`)) : el("span", "No budget move stands out yet."));
  }
  $("aiForm").onsubmit = async (e) => {
    e.preventDefault();
    const question = $("aiQ").value.trim();
    if (!question) return reply("Type a question first.");
    if (!MyAI.connected()) return demo();
    const data = state.campaigns.map((c) => ({
      name: c.name,
      platforms: c.ads.map((a) => ({ platform: nameOf(a.platform), dailyBudgetUsd: a.budget, running: a.on, ...Ads.totals(a.days) })),
    }));
    const language = { uz: "Uzbek", ru: "Russian" }[Settings.lang()] || "English";
    $("aiSend").disabled = true;
    reply("Thinking...");
    try {
      reply(await MyAI.ask(`These numbers are a simulation for practice, not real results. Be short and concrete. Answer in ${language}.`, question, data), true);
    } catch (err) {
      reply(err.message);
    }
    $("aiSend").disabled = false;
  };
  draw();
})();
