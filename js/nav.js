/* The application shell: the one sidebar and top bar of every app page. Expanded on a desktop,
   an icon rail on a tablet, a drawer on a phone. Icons: Lucide (ISC), lucide.dev/license. */
(function () {
  "use strict";
  const ICONS = {
    "dashboard": "<rect width=\"7\" height=\"9\" x=\"3\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"5\" x=\"14\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"9\" x=\"14\" y=\"12\" rx=\"1\"/><rect width=\"7\" height=\"5\" x=\"3\" y=\"16\" rx=\"1\"/>",
    "chart": "<path d=\"M3 3v16a2 2 0 0 0 2 2h16\"/><path d=\"M18 17V9\"/><path d=\"M13 17V5\"/><path d=\"M8 17v-3\"/>",
    "accounts": "<path d=\"M12 22v-5\"/><path d=\"M15 8V2\"/><path d=\"M17 8a1 1 0 0 1 1 1v4a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1z\"/><path d=\"M9 8V2\"/>",
    "map": "<path d=\"M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z\"/><path d=\"M15 5.764v15\"/><path d=\"M9 3.236v15\"/>",
    "grid": "<rect width=\"7\" height=\"7\" x=\"3\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"14\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"3\" y=\"14\" rx=\"1\"/>",
    "pen": "<path d=\"m18 13-.654-4.736a4 4 0 0 0-2.756-3.266l-9.163-2.9a2 2 0 0 0-2.017.493l-.82.819a2 2 0 0 0-.492 2.017l2.9 9.163a4 4 0 0 0 3.266 2.756L13 18\"/><path d=\"M18.648 12.352a1.205 1.205 0 0 1 1.704 0l1.296 1.296a1.205 1.205 0 0 1 0 1.704l-6.296 6.296a1.205 1.205 0 0 1-1.704 0l-1.296-1.296a1.205 1.205 0 0 1 0-1.704z\"/><path d=\"m3 3 6.586 6.586\"/><circle cx=\"11\" cy=\"11\" r=\"2\"/>",
    "calendar": "<path d=\"M8 2v3\"/><path d=\"M16 2v3\"/><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/><path d=\"M3 9h18\"/><path d=\"M8 13h.01\"/><path d=\"M12 13h.01\"/><path d=\"M16 13h.01\"/><path d=\"M8 17h.01\"/><path d=\"M12 17h.01\"/><path d=\"M16 17h.01\"/>",
    "tasks": "<rect width=\"8\" height=\"4\" x=\"8\" y=\"2\" rx=\"1\" ry=\"1\"/><path d=\"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2\"/><path d=\"M12 11h4\"/><path d=\"M12 16h4\"/><path d=\"M8 11h.01\"/><path d=\"M8 16h.01\"/>",
    "approve": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"m16 9-5.5 5.5L8 12\"/>",
    "box": "<path d=\"M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z\"/><path d=\"M12 22V12\"/><polyline points=\"3.29 7 12 12 20.71 7\"/><path d=\"m7.5 4.27 9 5.15\"/>",
    "inbox": "<polyline points=\"22 12 16 12 14 15 10 15 8 12 2 12\"/><path d=\"M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11\"/>",
    "heart": "<path d=\"M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5\"/>",
    "spark": "<path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\"/><path d=\"M20 2v4\"/><path d=\"M22 4h-4\"/><circle cx=\"4\" cy=\"20\" r=\"2\"/>",
    "chip": "<path d=\"M12 20v2\"/><path d=\"M12 2v2\"/><path d=\"M17 20v2\"/><path d=\"M17 2v2\"/><path d=\"M2 12h2\"/><path d=\"M2 17h2\"/><path d=\"M2 7h2\"/><path d=\"M20 12h2\"/><path d=\"M20 17h2\"/><path d=\"M20 7h2\"/><path d=\"M7 20v2\"/><path d=\"M7 2v2\"/><rect x=\"4\" y=\"4\" width=\"16\" height=\"16\" rx=\"2\"/><rect x=\"8\" y=\"8\" width=\"8\" height=\"8\" rx=\"1\"/>",
    "chat": "<path d=\"M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z\"/>",
    "link": "<path d=\"m11 6 1.5-1.5a5 5 0 0 1 8.415 3.51A5 5 0 0 1 19.5 11.5L18 13\"/><path d=\"m13 18-1.5 1.5a5 5 0 0 1-8.415-3.51A5 5 0 0 1 4.5 12.5L6 11\"/><path d=\"m9 15 6-6\"/>",
    "settings": "<path d=\"M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>",
    "help": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M9 9.5a3 2.5 0 0 1 6 0c0 2-2 2-3 3.5\"/><path d=\"M12 17h.01\"/>",
    "user": "<path d=\"M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2\"/><circle cx=\"12\" cy=\"7\" r=\"4\"/>",
    "megaphone": "<path d=\"M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z\"/><path d=\"M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14\"/><path d=\"M8 6v8\"/>",
    "panel": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M9 3v18\"/>",
    "close": "<path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/>",
    "menu": "<path d=\"M4 5h16\"/><path d=\"M4 12h16\"/><path d=\"M4 19h16\"/>",
    "bell": "<path d=\"M10.268 21a2 2 0 0 0 3.464 0\"/><path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\"/>",
    "logout": "<path d=\"m16 17 5-5-5-5\"/><path d=\"M21 12H9\"/><path d=\"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4\"/>",
    "bag": "<path d=\"M16 10a4 4 0 0 1-8 0\"/><path d=\"M3.103 6.034h17.794\"/><path d=\"M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z\"/>"
  };
  /* [address, name, icon]. No address means the module is planned and cannot be opened.
     "#settings" opens the settings popup; "#ai" is where the Connect AI button goes. */
  const GROUPS = [
    ["Workspace", [["live.html#home", "Overview", "dashboard"], ["campaigns.html", "Campaigns", "megaphone"], ["live.html#statistics", "Analytics", "chart"]]],
    ["Advertising", [["", "Ad accounts", "accounts"], ["map.html", "Media map", "map"], ["market.html", "Placements", "grid"], ["studio.html", "Creative studio", "pen"]]],
    ["Operations", [["", "Media calendar", "calendar"], ["", "Responsibilities", "tasks"], ["", "Approvals", "approve"]]],
    ["Marketplace", [["live.html#orders", "Orders", "box"], ["live.html#requests", "Requests", "inbox"], ["market.html#saved", "Saved", "heart"]]],
    ["Intelligence", [["live.html#advisor", "AI advisor", "spark"], ["#ai"], ["", "AI provider hub", "chip"]]],
    ["Communication", [["live.html#chat", "Chat", "chat"], ["live.html#referrals", "Referrals", "link"]]],
    ["Management", [["#settings", "Settings", "settings"], ["info.html#faq", "Help", "help"], ["live.html#profile", "Profile", "user"]]],
  ];
  const header = document.querySelector("header.top");
  if (!header) return;
  const el = (tag, className, text) => Object.assign(document.createElement(tag), { className: className || "", textContent: text || "" });
  const button = (className, text) => Object.assign(el("button", className, text), { type: "button" });

  function icon(name) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    for (const [key, value] of [["viewBox", "0 0 24 24"], ["class", "icon"], ["aria-hidden", "true"]]) svg.setAttribute(key, value);
    svg.innerHTML = ICONS[name]; /* fixed drawings from the list above, never text from a person */
    return svg;
  }
  /* An icon followed by the words, which a narrow screen hides from view but not from a screen reader. */
  function labelled(node, name) {
    const words = el("span", "label");
    words.append(...[...node.childNodes].filter((n) => n.nodeType === 3));
    node.prepend(icon(name), words);
    return node;
  }

  /* ---- Sidebar ---- */
  const side = el("aside", "side");
  side.id = "side";
  const nav = el("nav");
  nav.setAttribute("aria-label", "Sections");
  GROUPS.forEach(([title, links], i) => {
    const heading = el("p", "side-group", title);
    heading.id = `side-group-${i}`;
    const list = el("ul");
    list.setAttribute("aria-labelledby", heading.id);
    links.forEach(([href, label, name]) => {
      const item = el("li");
      if (href === "#ai") item.id = "sideAi";
      else {
        const node = !href ? el("span", "side-item side-planned") : href === "#settings" ? button("side-item") : el("a", "side-item");
        if (node.tagName === "A") node.href = href;
        node.dataset.tip = label;
        node.append(icon(name), el("span", "label", label));
        if (!href) node.append(el("em", "", "Planned"));
        if (label === "Saved") node.append(Object.assign(el("b"), { id: "wishCount" }));
        item.append(node);
      }
      list.append(item);
    });
    nav.append(heading, list);
  });
  const brand = el("a", "side-brand");
  brand.href = "index.html";
  brand.append(el("span", "label", "NightSky"));
  const foot = el("div", "side-foot");
  const fold = labelled(button("side-fold", "Collapse menu"), "panel");
  foot.append(fold);
  const close = labelled(button("side-close", "Close menu"), "close");
  side.append(brand, close, nav, foot);

  /* ---- Top bar: the same on every page. A page's own buttons stay, after being given an icon. ---- */
  const toggle = labelled(button("side-toggle", "Menu"), "menu");
  toggle.setAttribute("aria-controls", "side");
  const home = el("a", "brand", "NightSky");
  home.href = "index.html";
  const actions = el("div", "top-actions");
  const settings = labelled(button("head-btn", "Settings"), "settings");
  settings.id = "settingsBtn";
  settings.setAttribute("aria-expanded", "false");
  [["bell", "bell"], ["basketBtn", "bag"], [null, ""], ["logout", "logout"]].forEach(([id, name]) => {
    if (!id) return actions.append(settings);
    const own = document.getElementById(id);
    if (own) actions.append(labelled(own, name));
  });
  header.prepend(toggle, home);
  header.append(actions);

  const shade = el("div", "side-shade");
  const tip = el("div", "side-tip");
  tip.hidden = true;
  tip.setAttribute("aria-hidden", "true"); /* the words are already the control's name */
  /* First in the page, so the keyboard reaches the menu where it is seen: before the content. */
  document.body.prepend(side, shade, tip);
  if (document.getElementById("main")) {
    const skip = el("a", "skip-link", "Skip to content");
    skip.href = "#main";
    skip.onclick = (e) => { /* several pages use the address for their own screens */
      e.preventDefault();
      const main = document.getElementById("main");
      main.tabIndex = -1;
      main.focus();
    };
    document.body.prepend(skip);
  }
  document.body.classList.add("has-side");

  /* ---- Phone, tablet, desktop. The same widths are used in css/nav.css. ---- */
  const phone = matchMedia("(max-width: 639px)"), wide = matchMedia("(min-width: 1180px)");
  const isOpen = () => document.body.classList.contains("side-open");
  let small = false;
  try { small = localStorage.getItem("ns-side") === "small"; } catch (e) { /* storage blocked */ }

  function layout() {
    const rail = !isOpen() && !phone.matches && (small || !wide.matches);
    document.body.classList.toggle("side-small", small);
    document.body.classList.toggle("side-rail", rail);
    const words = fold.querySelector(".label");
    const next = rail ? "Expand menu" : "Collapse menu";
    if (words.dataset.words !== next) { words.dataset.words = next; words.textContent = next; }
    fold.dataset.tip = next;
    fold.setAttribute("aria-expanded", String(!rail));
    tip.hidden = true;
  }
  const drawer = (open) => {
    document.body.classList.toggle("side-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    /* While the drawer is open, the page behind it cannot be reached. */
    [...document.body.children].forEach((n) => { if (n !== side && n !== shade && n.tagName !== "DIALOG") n.inert = open; });
    layout();
  };
  let opener = toggle;
  const show = (from) => { opener = from; drawer(true); close.focus(); };
  const shut = () => { if (isOpen()) { drawer(false); opener.focus(); } };
  drawer(false);
  toggle.onclick = () => show(toggle);
  shade.onclick = close.onclick = shut;
  fold.onclick = () => {
    if (!wide.matches) return show(fold); /* a tablet has no room to push the page aside */
    small = !small;
    layout();
    try { localStorage.setItem("ns-side", small ? "small" : "wide"); } catch (e) { /* storage blocked */ }
  };
  [phone, wide].forEach((m) => m.addEventListener("change", () => drawer(false)));
  nav.addEventListener("click", (e) => {
    const item = e.target.closest("a, button");
    if (!item) return;
    drawer(false);
    if (item.dataset.tip === "Settings") {
      e.stopPropagation();
      settings.click();
      document.querySelector("#settingsPanel select")?.focus();
    }
  });

  /* In the rail, a name appears beside the icon under the pointer or the keyboard. */
  const name = (e) => {
    const item = e.target.closest(".side-item, .side-fold, .ai-connect");
    if (!item || !document.body.classList.contains("side-rail")) { tip.hidden = true; return; }
    tip.textContent = item.classList.contains("ai-connect") ? item.textContent
      : item.querySelector(".label").textContent + (item.querySelector("em") ? ` (${item.querySelector("em").textContent})` : "");
    tip.hidden = false;
    const box = item.getBoundingClientRect();
    tip.style.top = `${box.top + box.height / 2}px`;
  };
  side.addEventListener("pointerover", name);
  side.addEventListener("focusin", name);
  side.addEventListener("pointerleave", () => (tip.hidden = true));
  side.addEventListener("focusout", () => (tip.hidden = true));
  nav.addEventListener("scroll", () => (tip.hidden = true));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { tip.hidden = true; shut(); } });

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
    reveal();
  };
  /* On a short screen the list scrolls; keep the open page's entry in sight. */
  function reveal() {
    const a = nav.querySelector("[aria-current=page]");
    if (!a) return;
    const box = nav.getBoundingClientRect(), own = a.getBoundingClientRect();
    if (own.top < box.top) nav.scrollTop -= box.top - own.top + 8;
    else if (own.bottom > box.bottom) nav.scrollTop += own.bottom - box.bottom + 8;
  }
  ["hashchange", "popstate"].forEach((e) => window.addEventListener(e, current));
  /* Account tabs change the address without an event, so look again after any click. */
  document.addEventListener("click", () => setTimeout(current));
  current();
  /* Again once every script has added its part, such as Connect AI above the lower entries. */
  window.addEventListener("load", reveal);
})();
