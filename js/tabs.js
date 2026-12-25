/* Splits the app into screens. live.js decides what a person may see; this decides which screen is open. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const TABS = {
    home: ["stats", "home"],
    statistics: ["analyticsBox", "chartBox", "channelBox"],
    advisor: ["advisorBox"],
    referrals: ["referralBox"],
    market: ["create", "mine", "newListing"],
    orders: ["ordersBox"],
    requests: ["requestForm", "requestsBox"],
    chat: ["chatBox"],
    profile: ["profileBox"],
  };
  let current = "home";

  function go(name) {
    current = TABS[name] ? name : "home";
    Object.entries(TABS).forEach(([tab, ids]) => ids.forEach((id) => $(id).classList.toggle("off", tab !== current)));
    document.querySelectorAll("[data-tab]").forEach((b) => {
      if (b.parentElement.id === "nav") b.setAttribute("aria-current", b.dataset.tab === current ? "page" : "false");
    });
    if (location.hash !== `#${current}`) history.pushState(null, "", `#${current}`);
    if (current === "chat") $("chatLog").scrollTop = $("chatLog").scrollHeight;
    window.scrollTo({ top: 0 });
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-tab]");
    if (b) go(b.dataset.tab);
  });
  /* Back and forward buttons. */
  window.addEventListener("popstate", () => !$("nav").hidden && go(location.hash.slice(1)));

  window.Tabs = {
    go,
    /* Show or hide the menu when the person logs in or out. */
    enable(on) {
      $("nav").hidden = !on;
      if (on) go(location.hash.slice(1) || current);
      else {
        current = "home";
        Object.values(TABS).flat().forEach((id) => $(id).classList.remove("off"));
      }
    },
    badge(tab, count) {
      const b = document.querySelector(`#nav [data-tab="${tab}"]`);
      if (count) b.dataset.count = count;
      else delete b.dataset.count;
    },
  };
})();
