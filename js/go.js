/* Opens a referral link: counts the click, shows where it leads, then goes there. */
(async function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const code = new URLSearchParams(location.search).get("c") || "";
  const config = window.NIGHTSKY_CONFIG;
  let who = "";
  try {
    who = localStorage.getItem("ns-visitor") || crypto.randomUUID();
    localStorage.setItem("ns-visitor", who);
  } catch (e) { who = Math.random().toString(36).slice(2, 12); }
  try {
    const res = await fetch(`${config.url}/rest/v1/rpc/ref_open`, {
      method: "POST",
      headers: { apikey: config.key, "Content-Type": "application/json" },
      body: JSON.stringify({ c: code, who }),
    });
    const target = res.ok ? await res.json() : null;
    if (!target) throw new Error("missing");
    const url = new URL(target);
    if (!/^https?:$/.test(url.protocol)) throw new Error("missing");
    $("msg").textContent = `Taking you to ${url.hostname}`;
    Object.assign($("continue"), { href: url.href, hidden: false });
    setTimeout(() => location.replace(url.href), 1500);
  } catch (e) {
    $("msg").textContent = "This link does not work. It may have been removed.";
  }
})();
