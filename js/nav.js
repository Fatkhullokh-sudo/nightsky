/* The one sidebar of the site. On phones it is a drawer opened from the header. */
(function () {
  "use strict";
  const ICONS = {
    home: "M3 11 12 4l9 7M5 10v10h14V10", grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
    map: "M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14", heart: "M12 20 4 12a5 5 0 0 1 8-6 5 5 0 0 1 8 6z",
    chart: "M4 20V10M10 20V4M16 20v-7M22 20H2", pen: "M4 20h4L19 9l-4-4L4 16zM13 7l4 4", spark: "M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z",
    box: "M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8", inbox: "M4 13h5l1 3h4l1-3h5M4 13 7 5h10l3 8v6H4z", chat: "M4 5h16v11H9l-5 4z",
    link: "M10 14l4-4M8 11l-3 3a4 4 0 0 0 5 5l3-3M16 13l3-3a4 4 0 0 0-5-5l-3 3", user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-5 15-5 16 0",
    help: "M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 18h.01",
  };
  const GROUPS = [
    ["Explore", [["index.html", "Home", "home"], ["market.html", "Placements", "grid"], ["map.html", "Map", "map"], ["market.html#saved", "Saved", "heart"]]],
    ["Plan", [["campaigns.html", "Campaigns", "chart"], ["dashboard.html", "Analytics", "chart"], ["accounts.html", "Ad accounts", "link"], ["ai.html", "AI connections", "spark"], ["studio.html", "Creative studio", "pen"], ["live.html#advisor", "AI advisor", "spark"]]],
    ["My account", [["live.html#home", "Overview", "home"], ["live.html#orders", "Orders", "box"], ["live.html#requests", "Requests", "inbox"], ["live.html#chat", "Chat", "chat"],
      ["live.html#referrals", "Referrals", "link"], ["live.html#statistics", "Order results", "chart"], ["live.html#profile", "Profile", "user"]]],
    ["Help", [["info.html#faq", "Questions", "help"]]],
  ];
  const header = document.querySelector("header");
  if (!header) return;
  const el = (tag, className, text) => Object.assign(document.createElement(tag), { className: className || "", textContent: text || "" });

  function icon(name) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", ICONS[name]);
    svg.append(path);
    return svg;
  }

  const side = el("aside", "side");
  side.id = "side";
  const nav = el("nav");
  nav.setAttribute("aria-label", "Sections");
  GROUPS.forEach(([title, links]) => {
    nav.append(el("p", "side-group", title));
    links.forEach(([href, label, name]) => {
      const a = el("a");
      a.href = href;
      a.title = label;
      a.append(icon(name), el("span", "", label));
      if (label === "Saved") a.append(Object.assign(el("b"), { id: "wishCount" }));
      nav.append(a);
    });
  });
  const brand = el("a", "side-brand", "NightSky");
  brand.href = "index.html";
  const foot = el("div", "side-foot");
  const fold = el("button", "side-fold", "Collapse menu");
  fold.type = "button";
  foot.append(fold);
  /* Which set of practice data is shown */
  const spaces = el("div", "side-space");
  if (window.Workspace) {
    const label = el("label");
    const pick = el("select");
    pick.setAttribute("data-no-i18n", "");
    pick.append(...Workspace.list().map((w) => Object.assign(el("option", "", w.name), { value: w.id })));
    pick.value = Workspace.current().id;
    pick.onchange = () => { Workspace.choose(pick.value); location.reload(); };
    label.append(el("span", "", "Workspace"), pick);
    const more = el("details");
    const form = el("form");
    const name = el("input");
    name.maxLength = 40;
    name.setAttribute("aria-label", "New workspace name");
    const add = el("button", "", "Add");
    form.append(name, add);
    form.onsubmit = (e) => { e.preventDefault(); if (Workspace.add(name.value)) location.reload(); };
    more.append(el("summary", "", "New workspace"), form);
    spaces.append(label, more);
  }
  side.append(brand, spaces, nav, foot);

  const toggle = el("button", "side-toggle", "Menu");
  toggle.type = "button";
  toggle.setAttribute("aria-controls", "side");
  const shade = el("div", "side-shade");
  const main = document.querySelector("main");
  const skip = el("a", "skip-link", "Skip to content");
  skip.href = "#main";
  skip.onclick = (e) => { e.preventDefault(); main?.focus(); };
  header.prepend(toggle);
  document.body.prepend(skip);
  document.body.append(side, shade);
  document.body.classList.add("has-side");

  const drawer = (open) => {
    document.body.classList.toggle("side-open", open);
    toggle.setAttribute("aria-expanded", String(open));
  };
  drawer(false);
  toggle.onclick = () => drawer(!document.body.classList.contains("side-open"));
  shade.onclick = () => drawer(false);
  nav.addEventListener("click", (e) => { if (e.target.closest("a")) drawer(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") drawer(false); });

  const folded = (on) => {
    document.body.classList.toggle("side-small", on);
    fold.setAttribute("aria-pressed", String(on));
  };
  try { folded(localStorage.getItem("ns-side") === "small"); } catch (e) { folded(false); }
  fold.onclick = () => {
    const on = !document.body.classList.contains("side-small");
    folded(on);
    try { localStorage.setItem("ns-side", on ? "small" : "wide"); } catch (e) { /* storage blocked */ }
  };

  const current = () => {
    const page = location.pathname.split("/").pop() || "index.html";
    nav.querySelectorAll("a").forEach((a) => {
      const [file, hash = ""] = a.getAttribute("href").split("#");
      let here = file === page;
      if (file === "live.html") here = here && (location.hash.slice(1) || "home") === hash;
      else if (file === "market.html") here = here && (location.hash === "#saved") === (hash === "saved");
      if (here) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
  };
  ["hashchange", "popstate"].forEach((e) => window.addEventListener(e, current));
  /* Account tabs change the address without an event, so look again after any click. */
  document.addEventListener("click", () => setTimeout(current));
  current();
})();
