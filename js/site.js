/* Home page interactions. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text || "" }, props);
  const pressed = (group, button) => [...group.children].forEach((b) => b.setAttribute("aria-pressed", String(b === button)));

  /* Menu on small screens */
  const setMenu = (open) => {
    $("menuBtn").setAttribute("aria-expanded", String(open));
    $("menu").classList.toggle("open", open);
  };
  $("menuBtn").onclick = () => {
    const open = $("menuBtn").getAttribute("aria-expanded") !== "true";
    setMenu(open);
    if (open) $("menu").querySelector("a, button").focus();
  };
  $("menu").addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || $("menuBtn").getAttribute("aria-expanded") !== "true") return;
    setMenu(false);
    $("menuBtn").focus();
  });
  const onScroll = () => $("bar").classList.toggle("scrolled", window.scrollY > 10);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* Someone already signed in on this browser gets a link to their account instead. */
  try {
    if (Object.keys(localStorage).some((k) => /^sb-.*-auth-token$/.test(k))) {
      $("loginLink").hidden = true;
      $("signupLink").textContent = "My account";
      $("signupLink").href = "live.html";
    }
  } catch (e) { /* storage blocked: keep the normal links */ }

  /* The street: one headline on every placement */
  const paint = () => {
    const text = $("headline").value.trim() || "Your headline here";
    document.querySelectorAll(".street .ad").forEach((a) => (a.textContent = text));
  };
  $("headline").addEventListener("input", paint);
  const choose = (name) => {
    $("street").dataset.active = name;
    pressed($("spots"), $("spots").querySelector(`[data-spot="${name}"]`));
    $("spotLink").href = `market.html#c/${{ billboard: "Billboard", bus: "Bus", phone: "Blogger", tv: "TV" }[name]}`;
  };
  $("spots").addEventListener("click", (e) => { if (e.target.dataset.spot) choose(e.target.dataset.spot); });
  $("street").addEventListener("click", (e) => {
    const spot = e.target.closest(".spot");
    if (spot) choose(["billboard", "bus", "phone", "tv"].find((n) => spot.classList.contains(n)));
  });
  paint();
  $("pauseMotion").onclick = (e) => {
    const paused = e.currentTarget.getAttribute("aria-pressed") !== "true";
    e.currentTarget.setAttribute("aria-pressed", String(paused));
    $("street").classList.toggle("paused", paused);
  };

  /* Ad type explorer */
  const TYPES = [
    ["Billboards", "Static banners and video screens on the street.", ["Static banner, per day", "Video on screen, per day"], "Billboard"],
    ["Buses", "Your ad travels the whole route.", ["Full wrap, per month", "Side or rear banner, per month", "Inside poster, per month", "Inside screen video, per day"], "Bus"],
    ["TV and radio", "Owners show the hours their slot is on air.", ["30-second spot", "Per minute", "Sponsored segment on TV"], "TV"],
    ["Instagram", "Reach the followers of a blogger people already watch.", ["Story or stories series", "Photo post or carousel", "Reel"], "Blogger"],
    ["Telegram", "Posts in channels and blogger pages.", ["Post, photo or video", "Pinned post, per day"], "Telegram"],
    ["YouTube and TikTok", "Video that shows your product in use.", ["Mention or dedicated video", "YouTube Short", "TikTok video or live mention"], "Blogger"],
  ];
  function openTab(i, focus) {
    [...$("tabs").children].forEach((t, n) => {
      t.setAttribute("aria-selected", String(n === i));
      t.tabIndex = n === i ? 0 : -1;
      if (n === i && focus) t.focus();
    });
    const [name, about, formats, channel] = TYPES[i];
    const list = el("ul");
    list.append(...formats.map((f) => el("li", f)));
    $("panel").setAttribute("aria-labelledby", `tab${i}`);
    $("panel").replaceChildren(el("h3", name), el("p", about), list, el("a", `Find ${name} offers`, { href: `market.html#c/${channel}`, className: "btn small" }));
  }
  TYPES.forEach(([name], i) => {
    const t = el("button", name, { type: "button", id: `tab${i}` });
    t.setAttribute("role", "tab");
    t.setAttribute("aria-controls", "panel");
    t.onclick = () => openTab(i);
    $("tabs").append(t);
  });
  $("tabs").addEventListener("keydown", (e) => {
    const move = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!move) return;
    e.preventDefault();
    const now = [...$("tabs").children].indexOf(document.activeElement);
    openTab((now + move + TYPES.length) % TYPES.length, true);
  });
  openTab(0);

  /* The order journey, from either side */
  const JOURNEY = {
    advertiser: [["Choose", "Filter placements and read the owner's profile."], ["Talk", "Ask your questions in the chat."], ["Send", "Submit your Uzbek text or script for review."], ["Pay", "After approval, press pay. It is simulated for now."], ["Check", "Open the proof and close the order."]],
    owner: [["Join", "Create an account and wait for approval."], ["List", "Add your channels and a price for each format."], ["Review", "Approve a script or ask for changes."], ["Publish", "Run the ad once it is paid."], ["Prove", "Send a link, views and leads."]],
  };
  function showJourney(who) {
    const steps = JOURNEY[who];
    const pick = (i) => {
      [...$("journey").children].forEach((li, n) => {
        li.classList.toggle("done", n <= i);
        li.firstChild.setAttribute("aria-current", n === i ? "step" : "false");
      });
      $("stepDetail").textContent = steps[i][1];
    };
    $("journey").replaceChildren(...steps.map(([name], i) => {
      const li = el("li");
      li.append(el("button", name, { type: "button", onclick: () => pick(i) }));
      return li;
    }));
    pick(0);
  }
  $("who").addEventListener("click", (e) => {
    if (!e.target.dataset.who) return;
    pressed($("who"), e.target);
    showJourney(e.target.dataset.who);
  });
  showJourney("advertiser");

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
