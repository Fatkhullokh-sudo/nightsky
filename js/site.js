/* Home page interactions. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  /* Menu on small screens */
  const setMenu = (open) => {
    $("menuBtn").setAttribute("aria-expanded", String(open));
    $("menu").classList.toggle("open", open);
  };
  $("menuBtn").onclick = () => setMenu($("menuBtn").getAttribute("aria-expanded") !== "true");
  $("menu").addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });
  /* Someone already signed in on this browser gets a link to their account instead. */
  try {
    if (Object.keys(localStorage).some((k) => /^sb-.*-auth-token$/.test(k))) {
      $("loginLink").hidden = true;
      $("signupLink").textContent = "My account";
      $("signupLink").href = "live.html";
    }
  } catch (e) { /* storage blocked: keep the normal links */ }

  /* Your own film, when a file is listed in js/media.js */
  const hero = window.Media && Media.config.hero.video;
  if (hero) {
    const video = $("film").querySelector("video");
    video.src = hero;
    if (Media.config.hero.poster) video.poster = Media.config.hero.poster;
    $("film").hidden = false;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) video.play().catch(() => {});
  }

  /* Fees, using the same function as the rest of the site */
  const money = (n) => "$" + n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  function calc() {
    const count = +$("count").value;
    $("countOut").textContent = count;
    const f = NightSky.fees(Math.max(0, +$("unitPrice").value || 0) * count);
    $("pays").textContent = money(f.customerPays);
    $("gets").textContent = money(f.ownerReceives);
    $("keeps").textContent = money(f.nightskyRevenue);
  }
  $("unitPrice").addEventListener("input", calc);
  $("count").addEventListener("input", calc);
  calc();
})();
