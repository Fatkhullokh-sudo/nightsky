/* Map of sample placements. The list, the markers and the details always show the same set. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text ?? "" }, props);
  const own = (node) => { node.setAttribute("data-no-i18n", ""); return node; };
  const money = (n) => "$" + n.toLocaleString("en-US");
  const read = () => { try { return JSON.parse(localStorage.getItem("ns-basket")) || {}; } catch (e) { return {}; } };

  Object.keys(Inventory.CITIES).forEach((c) => $("mCity").append(el("option", c, { value: c })));

  const map = L.map("map", { scrollWheelZoom: false }).setView([41, 66.5], 6);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: "&copy; OpenStreetMap contributors" }).addTo(map);
  const group = L.markerClusterGroup({ maxClusterRadius: 45 });
  map.addLayer(group);
  const markers = new Map();
  let chosen = null;
  const today = new Date();
  let month = new Date(today.getFullYear(), today.getMonth(), 1);

  function calendar(p) {
    const box = el("div");
    const head = el("div", "", { className: "calnav" });
    const move = (step, label, sign) => {
      const b = el("button", sign, { type: "button", onclick: () => { month = new Date(month.getFullYear(), month.getMonth() + step, 1); detail(); } });
      b.setAttribute("aria-label", label);
      return b;
    };
    head.append(move(-1, "Previous month", "‹"), own(el("b", month.toLocaleString("en-US", { month: "long", year: "numeric" }))), move(1, "Next month", "›"));
    const grid = el("div", "", { className: "cal" });
    ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].forEach((d) => grid.append(el("span", d, { className: "head" })));
    for (let i = (month.getDay() + 6) % 7; i > 0; i--) grid.append(el("span", "", { className: "head" }));
    const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    for (let d = 1; d <= days; d++) {
      const busy = Inventory.booked(p.id, month.getFullYear(), month.getMonth() + 1, d);
      const cell = el("span", d, { className: busy ? "busy" : "", title: busy ? "Booked (sample)" : "Free (sample)" });
      grid.append(cell);
    }
    box.append(head, grid, el("p", "Crossed out days are booked. Sample data.", { className: "soft" }));
    return box;
  }

  function addButton(p) {
    const b = el("button", read()[p.id] ? "In your basket" : "Add to campaign", { type: "button", className: "primary", disabled: !!read()[p.id] });
    b.onclick = () => {
      const basket = read();
      basket[p.id] = 1;
      try { localStorage.setItem("ns-basket", JSON.stringify(basket)); } catch (e) { return; }
      detail();
    };
    return b;
  }

  function detail() {
    const p = Inventory.items.find((x) => x.id === chosen);
    $("mDetail").hidden = !p;
    if (!p) return;
    const art = el("div");
    art.innerHTML = Media.art(p.channel, 0); /* our own drawing */
    art.append(el("p", "Illustration, not a photograph.", { className: "soft" }));
    const facts = el("div");
    facts.append(own(el("h2", p.name)));
    const dl = el("dl");
    [["City", p.city], ["Channel", p.channel], ["Format", p.format], ["Owner", p.owner], ["Price", `${money(p.price)} / ${p.unit}`],
      ["Viewers (sample)", p.audience.toLocaleString("en-US")], ["On air", p.time_slot]].filter(([, v]) => v)
      .forEach(([k, v]) => dl.append(el("dt", k), el("dd", v)));
    const links = el("p");
    links.append(addButton(p), " ", el("a", "Open in placements", { href: `market.html#p/${p.id}`, className: "btn" }),
      " ", el("a", "Go to basket", { href: "market.html#basket", className: "btn" }));
    facts.append(dl, links);
    const grid = el("div", "", { className: "detail-grid" });
    grid.append(art, facts, calendar(p));
    $("mDetail").replaceChildren(grid);
  }

  function choose(id, fly) {
    chosen = id;
    $("mList").querySelectorAll("button").forEach((b) => b.setAttribute("aria-current", String(b.dataset.id === id)));
    if (fly && markers.has(id)) group.zoomToShowLayer(markers.get(id), () => markers.get(id).openTooltip());
    detail();
  }

  function draw() {
    const found = Inventory.filter(Inventory.items, { city: $("mCity").value, channel: $("mChannel").value, max: +$("mMax").value });
    $("mFound").textContent = found.length;
    group.clearLayers();
    markers.clear();
    found.forEach((p) => {
      const m = L.circleMarker([p.lat, p.lng], { radius: 9, color: "#fff", weight: 2, fillColor: "#e600a8", fillOpacity: 1 });
      m.bindTooltip(el("span", `${p.name} · ${money(p.price)}`));
      m.on("click", () => choose(p.id, false));
      markers.set(p.id, m);
    });
    group.addLayers([...markers.values()]);
    $("mList").replaceChildren(...(found.length ? found.map((p) => {
      const li = el("li");
      const b = el("button", "", { type: "button", onclick: () => choose(p.id, true) });
      b.dataset.id = p.id;
      b.append(own(el("b", p.name)), own(el("small", `${p.city} · ${p.channel} · ${money(p.price)} / ${p.unit}`)));
      li.append(b);
      return li;
    }) : [el("li", "Nothing matches these filters.")]));
    if (!found.some((p) => p.id === chosen)) chosen = null;
    if (found.length) map.fitBounds(group.getBounds().pad(0.15), { maxZoom: 13 });
    choose(chosen, false);
  }

  ["mCity", "mChannel", "mMax"].forEach((id) => ($(id).oninput = draw));
  draw();
})();
