(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const money = (n) => "$" + n.toLocaleString("en-US", { maximumFractionDigits: 2 });

  /* Storage can be unavailable (private mode, blocked), so fall back to memory. */
  function load(key) {
    try {
      const v = JSON.parse(localStorage.getItem(key));
      return Array.isArray(v) ? v : [];
    } catch (e) { return []; }
  }
  function store(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* keep in memory */ }
  }

  let campaigns = load("nightsky.campaigns");
  let orders = load("nightsky.orders");

  function row(text, buttons) {
    const li = document.createElement("li");
    li.textContent = text;
    buttons.forEach(([label, onClick]) => {
      const b = document.createElement("button");
      b.textContent = label;
      b.addEventListener("click", onClick);
      li.append(b);
    });
    return li;
  }

  function show(id, rows, empty) {
    $(id).replaceChildren(...(rows.length ? rows : [row(empty, [])]));
  }

  function renderCampaigns() {
    show("campaigns", campaigns.map((c, i) => row(
      `${c.name}: ${money(c.budget)} (weights ${c.weights.join(" / ")})`,
      [
        ["Load", () => {
          $("budget").value = c.budget;
          document.querySelectorAll(".w").forEach((el, n) => (el.value = c.weights[n]));
          $("budget").dispatchEvent(new Event("input", { bubbles: true }));
        }],
        ["Delete", () => { campaigns.splice(i, 1); store("nightsky.campaigns", campaigns); renderCampaigns(); }],
      ]
    )), "No saved campaigns yet.");
  }

  function renderScreens() {
    const days = +$("days").value;
    show("screens", SCREENS.map((s) => {
      const q = NightSky.quote(s, days);
      const head = `${s.place} (${s.owner}), ${money(s.pricePerDay)} per day. `;
      if (!q) return row(head + `Choose 1 to ${s.daysAvailable} whole days.`, []);
      return row(head + `You pay ${money(q.customerPays)}.`, [["Request", () => {
        orders.push({ place: s.place, days, total: q.customerPays, status: "requested" });
        store("nightsky.orders", orders);
        renderOrders();
      }]]);
    }), "No screens listed.");
  }

  function renderOrders() {
    show("orders", orders.map((o, i) => row(
      `${o.place}, ${o.days} days, ${money(o.total)}: ${o.status}`,
      NightSky.nextStatuses(o.status).map((s) => [
        { accepted: "Accept", live: "Go live", completed: "Complete", cancelled: "Cancel" }[s],
        () => { orders[i] = NightSky.advance(o, s); store("nightsky.orders", orders); renderOrders(); },
      ])
    )), "No orders yet.");
  }

  $("save").addEventListener("click", () => {
    const budget = +$("budget").value;
    if (!(budget > 0)) return;
    campaigns.push({
      name: $("name").value.trim() || "Untitled",
      budget,
      weights: [...document.querySelectorAll(".w")].map((el) => +el.value),
    });
    store("nightsky.campaigns", campaigns);
    renderCampaigns();
  });
  $("days").addEventListener("input", renderScreens);

  renderCampaigns();
  renderScreens();
  renderOrders();
})();
