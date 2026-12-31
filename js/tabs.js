/* Splits the app into screens. live.js decides what a person may see; this decides which screen is open. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const TABS = {
    home: ["stats", "overview", "home"],
    statistics: ["analyticsBox", "chartBox", "channelBox"],
    advisor: ["advisorBox"],
    referrals: ["referralBox"],
    market: ["create", "mine", "newListing"],
    orders: ["ordersBox"],
    requests: ["requestForm", "requestsBox"],
    chat: ["chatBox"],
    profile: ["profileBox"],
  };
  const TITLES = { home: "Overview", statistics: "Analytics", advisor: "AI advisor", referrals: "Referrals", market: "Market",
    orders: "Orders", requests: "Requests", chat: "Chat", profile: "Your profile" };
  let current = "home";
  let signedIn = false;

  function go(name) {
    current = TABS[name] ? name : "home";
    Object.entries(TABS).forEach(([tab, ids]) => ids.forEach((id) => $(id).classList.toggle("off", tab !== current)));
    $("pageTitle").textContent = TITLES[current];
    $("pageTitle").hidden = false;
    if (location.hash !== `#${current}`) history.pushState(null, "", `#${current}`);
    if (current === "chat") $("chatLog").scrollTop = $("chatLog").scrollHeight;
    window.scrollTo({ top: 0 });
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-tab]");
    if (b) go(b.dataset.tab);
  });
  /* Back and forward buttons. */
  window.addEventListener("popstate", () => signedIn && go(location.hash.slice(1)));

  window.Tabs = {
    go,
    /* Open the account screens when the person logs in; clear them on log out. */
    enable(on) {
      signedIn = on;
      $("pageTitle").hidden = !on;
      if (on) go(location.hash.slice(1) || current);
      else {
        current = "home";
        Object.values(TABS).flat().forEach((id) => $(id).classList.remove("off"));
      }
    },
    badge(tab, count) {
      const b = document.querySelector(`.side a[href="live.html#${tab}"]`);
      if (count) b.dataset.count = count;
      else delete b.dataset.count;
    },
  };
})();
