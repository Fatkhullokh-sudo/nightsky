/* Sidebar and top bar of the new interface. Pages call Shell.init({ title, search, notices }). */
(function (root) {
  "use strict";
  const { icon } = root.Icons;
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text ?? "" }, props);

  /* [label, icon, address]. No address means the page does not exist yet. */
  const NAV = [
    ["Workspace", [["Overview", "overview", "dashboard.html"], ["AI Assistant", "ai", "live.html#advisor"]]],
    ["Advertising", [["Campaigns", "campaigns", "campaigns.html"], ["Ad Accounts", "accounts"], ["Create Campaign", "create", "campaigns.html#newCampaign"], ["Creatives", "creatives", "studio.html"]]],
    ["Analytics", [["Performance", "performance", "live.html#statistics"], ["Reports", "reports"]]],
    ["Integrations", [["Advertising Platforms", "platforms", "campaigns.html#connections"], ["AI Connections", "aiconn", "campaigns.html#askAi"]]],
    ["Management", [["Approvals", "approvals", "live.html#orders"], ["Activity Log", "activity"], ["Settings", "settings", "live.html#profile"]]],
  ];

  /* One open menu at a time; closes on Escape or a click elsewhere. */
  let open = null;
  function close(refocus) {
    if (!open) return;
    open.menu.remove();
    open.button.setAttribute("aria-expanded", "false");
    if (refocus) open.button.focus();
    open = null;
  }
  function menu(button, items, place) {
    button.setAttribute("aria-expanded", "false");
    button.onclick = (e) => {
      e.stopPropagation();
      const same = open && open.button === button;
      close();
      if (same) return;
      const box = el("div", "", { className: "pop" });
      items().forEach(([label, action]) => {
        if (!action) return box.append(el("p", label));
        box.append(typeof action === "string" ? el("a", label, { href: action }) : el("button", label, { type: "button", onclick: () => { close(); action(); } }));
      });
      document.body.append(box);
      const r = button.getBoundingClientRect();
      box.style.position = "fixed";
      box.style.left = `${Math.max(8, Math.min(innerWidth - box.offsetWidth - 8, place === "up" ? r.left : r.right - box.offsetWidth))}px`;
      box.style.top = `${place === "up" ? r.top - box.offsetHeight - 6 : r.bottom + 6}px`;
      button.setAttribute("aria-expanded", "true");
      open = { button, menu: box };
    };
  }

  function init({ title, group, search, notices }) {
    const side = el("aside", "", { className: "side", id: "side" });
    const brand = el("a", "", { className: "side-brand", href: "index.html" });
    brand.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2c.9 5.6 4.4 9.1 10 10-5.6.9-9.1 4.4-10 10-.9-5.6-4.4-9.1-10-10 5.6-.9 9.1-4.4 10-10z"/></svg>';
    brand.append("NightSky");
    const nav = el("nav", "", { className: "side-nav", ariaLabel: "Main" });
    const here = location.pathname.split("/").pop();
    NAV.forEach(([name, links]) => {
      nav.append(el("p", name, { className: "side-group" }));
      links.forEach(([label, key, href]) => {
        const item = el(href ? "a" : "span", "", { className: href ? "side-link" : "side-link soon" });
        item.append(icon(key), el("span", label));
        if (href) item.href = href;
        else item.append(el("small", "Soon"));
        if (href === here) item.setAttribute("aria-current", "page");
        nav.append(item);
      });
    });
    const foot = el("div", "", { className: "side-foot" });
    const account = el("button", "", { type: "button", className: "account" });
    foot.append(account);
    side.append(brand, nav, foot);

    const top = el("header", "", { className: "top" });
    const burger = el("button", "", { type: "button", className: "btn quiet icon-only menu-btn", ariaLabel: "Open menu" });
    burger.append(icon("menu"));
    burger.setAttribute("aria-controls", "side");
    const crumbs = el("div", "", { className: "crumbs" });
    crumbs.append(el("span", group), el("span", "/"), el("b", title));
    const find = el("div", "", { className: "search" });
    const input = el("input", "", { type: "search", placeholder: "Search campaigns and pages", ariaLabel: "Search campaigns and pages", autocomplete: "off" });
    const results = el("div", "", { className: "pop", hidden: true });
    results.style.cssText = "left:0;right:0;top:40px;max-width:none";
    find.append(icon("search"), input, results);
    const bell = el("button", "", { type: "button", className: "btn quiet icon-only", ariaLabel: "Notifications" });
    bell.append(icon("bell"));
    const dot = el("span", "", { className: "dot", hidden: true });
    bell.append(dot);
    const me = el("button", "", { type: "button", className: "btn quiet icon-only", ariaLabel: "Your account" });
    me.append(icon("user"));
    /* There is one workspace per person until shared workspaces exist, so this is a label. */
    top.append(burger, crumbs, el("span", "Personal workspace", { className: "workspace" }), find, bell, me);

    const main = document.getElementById("main");
    const wrap = el("div", "", { className: "main" });
    main.before(wrap);
    wrap.append(top, main);
    const shade = el("div", "", { className: "shade" });
    document.body.prepend(el("a", "Skip to content", { className: "skip", href: "#main" }), side, shade);

    const drawer = (on) => {
      document.body.classList.toggle("side-open", on);
      burger.setAttribute("aria-expanded", String(on));
      if (on) nav.querySelector("a").focus();
    };
    drawer(false);
    burger.onclick = () => drawer(true);
    shade.onclick = () => drawer(false);
    nav.addEventListener("click", (e) => { if (e.target.closest("a")) drawer(false); });

    input.oninput = () => {
      const q = input.value.trim().toLowerCase();
      const pages = NAV.flatMap(([, l]) => l).filter(([, , href]) => href).map(([label, , href]) => [label, href]);
      const found = q ? search().concat(pages).filter(([label]) => label.toLowerCase().includes(q)).slice(0, 8) : [];
      results.replaceChildren(...(found.length ? found.map(([label, href]) => el("a", label, { href })) : [el("p", "Nothing found")]));
      results.hidden = !q;
    };
    document.addEventListener("click", (e) => {
      if (open && !open.menu.contains(e.target)) close();
      if (!find.contains(e.target)) results.hidden = true;
    });
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      close(true);
      results.hidden = true;
      if (document.body.classList.contains("side-open")) { drawer(false); burger.focus(); }
    });

    let user = null, signOut = null;
    const userItems = () => (user
      ? [[user.email, null], ["My account", "live.html#home"], ["Profile and privacy", "live.html#profile"], ["Log out", signOut]]
      : [["You are not logged in.", null], ["Log in", "live.html#login"], ["Create an account", "live.html#signup"]]);
    menu(me, userItems);
    menu(account, userItems, "up");
    menu(bell, () => { const list = notices(); return list.length ? list : [["Nothing needs your attention.", null]]; });

    function setUser(next, out) {
      user = next; signOut = out;
      const name = user ? (user.name || user.email) : "Guest";
      const words = el("span", name);
      words.append(el("small", user ? "Personal workspace" : "Practice only"));
      account.replaceChildren(el("span", name[0].toUpperCase(), { className: "avatar" }), words, icon("chevron"));
    }
    setUser(null);
    return { setUser, refresh: () => (dot.hidden = !notices().length) };
  }

  root.Shell = { init };
})(this);
