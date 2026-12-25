/* One row of links to every screen, shown under the header on each page. */
(function () {
  "use strict";
  const PAGES = [["index.html", "Home"], ["campaigns.html", "Campaigns"], ["market.html", "Placements"], ["market.html#saved", "Saved"], ["market.html#basket", "Basket"],
    ["live.html#orders", "Orders"], ["live.html#requests", "Requests"], ["live.html#chat", "Chat"], ["live.html#referrals", "Referrals"],
    ["live.html#statistics", "Analytics"], ["live.html#advisor", "AI advisor"], ["live.html#profile", "Profile"], ["info.html#faq", "Questions"]];
  const header = document.querySelector("header");
  if (!header) return;
  const nav = document.createElement("nav");
  nav.className = "sitenav";
  nav.setAttribute("aria-label", "All pages");
  nav.append(...PAGES.map(([href, label]) => Object.assign(document.createElement("a"), { href, textContent: label })));
  header.after(nav);

  const current = () => {
    const page = location.pathname.split("/").pop() || "index.html";
    nav.querySelectorAll("a").forEach((a) => {
      const [file, hash = ""] = a.getAttribute("href").split("#");
      const here = file === page && (file === "index.html" || location.hash.slice(1) === hash);
      if (here) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
  };
  ["hashchange", "popstate"].forEach((e) => window.addEventListener(e, current));
  /* Account tabs change the address without an event, so look again after any click. */
  document.addEventListener("click", () => setTimeout(current));
  current();
})();
