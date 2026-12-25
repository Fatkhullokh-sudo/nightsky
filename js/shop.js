/* Placements page: browse, compare, save and add to a basket, then send ads for review. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text || "" }, props);
  const money = (n) => "$" + Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } };

  const example = (id, name, channel, format, unit, price, audience, more) =>
    Object.assign({ id, name, channel, format, unit, price, audience, platform: "", time_slot: "", example: true }, more);
  const EXAMPLES = [
    example("x1", "Amir Temur square screen", "Billboard", "Video on screen", "day", 90, 40000),
    example("x2", "Chilanzar roadside banner", "Billboard", "Static banner", "day", 45, 22000),
    example("x3", "City bus, full wrap", "Bus", "Full wrap", "month", 600, 150000),
    example("x4", "Bus inside posters", "Bus", "Inside poster", "month", 120, 30000),
    example("x5", "Evening TV spot", "TV", "30-second spot", "airing", 200, 90000, { time_slot: "19:00 to 22:00" }),
    example("x6", "Morning radio minute", "Radio", "Per minute", "minute", 40, 25000, { time_slot: "08:00 to 10:00" }),
    example("x7", "Food channel post", "Telegram", "Post", "post", 70, 18000),
    example("x8", "Lifestyle story", "Blogger", "Story", "story", 60, 12000, { platform: "Instagram" }),
    example("x9", "Tech video mention", "Blogger", "Integrated mention", "video", 250, 35000, { platform: "YouTube" }),
  ];

  let db = null, user = null, listings = EXAMPLES, limit = 6;
  let wish = read("ns-wish", []), basket = read("ns-basket", {}), recent = read("ns-recent", []);
  const compare = new Set();
  const byId = (id) => listings.find((l) => String(l.id) === String(id));

  let toastTimer;
  function toast(message) {
    $("toast").textContent = message;
    $("toast").classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("toast").classList.remove("on"), 2800);
  }

  function picture(l, view) {
    const photos = Media.config.photos[l.channel] || [];
    const box = el("span", "", { className: "art" });
    if (photos[view]) box.append(el("img", "", { src: photos[view], alt: "", loading: "lazy" }));
    else box.innerHTML = Media.art(l.channel, view); /* our own drawing, no user text in it */
    return box;
  }

  const own = (node) => { node.setAttribute("data-no-i18n", ""); return node; };
  const facts = (l) => [["Channel", l.channel], ["Platform", l.platform], ["Format", l.format], ["Sold per", l.unit],
    ["On air", l.time_slot], ["Viewers (owner's figure)", l.audience ? Number(l.audience).toLocaleString("en-US") : ""]].filter(([, v]) => v);
  const button = (label, className, onclick) => el("button", label, { type: "button", className, onclick });

  function toggleWish(id) {
    id = String(id);
    wish = wish.includes(id) ? wish.filter((x) => x !== id) : wish.concat(id);
    write("ns-wish", wish);
    toast(wish.includes(id) ? "Saved to your list." : "Removed from your list.");
    counts();
    if (!location.hash.startsWith("#p/")) route();
  }

  function setQty(id, qty) {
    if (qty < 1) delete basket[id];
    else basket[id] = Math.min(999, Math.floor(qty));
    write("ns-basket", basket);
    counts();
    drawDrawer();
    if (location.hash === "#basket") drawBasket();
  }

  function add(id, qty = 1) {
    setQty(id, (basket[id] || 0) + qty);
    toast("Added to your basket.");
    $("basketBtn").classList.remove("bump");
    void $("basketBtn").offsetWidth; /* restart the animation */
    $("basketBtn").classList.add("bump");
  }

  const inBasket = () => Object.entries(basket).map(([id, qty]) => ({ l: byId(id), qty })).filter((x) => x.l);
  const subtotal = () => inBasket().reduce((s, x) => s + x.l.price * x.qty, 0);

  function counts() {
    const items = inBasket().reduce((s, x) => s + x.qty, 0);
    $("basketCount").textContent = items || "";
    $("wishCount").textContent = wish.filter(byId).length || "";
    $("compareBtn").hidden = compare.size < 2;
    $("compareCount").textContent = compare.size;
  }

  function card(l) {
    const li = el("li", "", { className: "product" });
    const media = el("a", "", { href: `#p/${l.id}`, className: "media" });
    media.setAttribute("aria-label", l.name);
    media.append(picture(l, 0), picture(l, 2));
    const heart = button(wish.includes(String(l.id)) ? "♥" : "♡", "heart", () => {
      toggleWish(l.id);
      heart.textContent = wish.includes(String(l.id)) ? "♥" : "♡";
      heart.setAttribute("aria-pressed", wish.includes(String(l.id)));
    });
    heart.setAttribute("aria-label", "Save");
    heart.setAttribute("aria-pressed", wish.includes(String(l.id)));
    const box = el("input", "", { type: "checkbox", checked: compare.has(String(l.id)) });
    box.onchange = () => {
      if (box.checked && compare.size === 3) { box.checked = false; return toast("Compare up to 3 at a time."); }
      compare[box.checked ? "add" : "delete"](String(l.id));
      counts();
    };
    const label = el("label", "", { className: "check" });
    label.append(box, el("span", "Compare"));
    const price = el("p", "", { className: "price" });
    price.append(el("b", money(l.price)), el("span", ` / ${l.unit}`));
    const actions = el("div", "", { className: "actions" });
    actions.append(button("Add to basket", "primary", () => add(String(l.id))), button("Quick view", "", () => quickView(l)));
    li.append(media, heart, own(el("h3", l.name)), el("p", [l.channel, l.platform, l.format].filter(Boolean).join(" · "), { className: "soft" }), price);
    if (l.example) li.append(el("p", "Example", { className: "tag" }));
    li.append(actions, label);
    return li;
  }

  function filtered() {
    const channel = $("fChannel").value, max = +$("fMax").value, q = $("search").value.trim().toLowerCase();
    const list = listings.filter((l) => (!channel || l.channel === channel) && (!max || l.price <= max) &&
      (!q || `${l.name} ${l.channel} ${l.platform} ${l.format}`.toLowerCase().includes(q)));
    const sort = $("fSort").value;
    if (sort === "low") list.sort((a, b) => a.price - b.price);
    else if (sort === "high") list.sort((a, b) => b.price - a.price);
    else if (sort === "audience") list.sort((a, b) => (b.audience || 0) - (a.audience || 0));
    else list.sort((a, b) => (b.id > a.id ? 1 : -1));
    return list;
  }

  function drawGrid() {
    const onlyWish = location.hash === "#saved";
    const list = filtered().filter((l) => !onlyWish || wish.includes(String(l.id)));
    $("gridTitle").textContent = onlyWish ? "Saved placements" : "All placements";
    $("found").textContent = String(list.length);
    $("grid").replaceChildren(...(list.length ? list.slice(0, limit).map(card)
      : [el("li", onlyWish ? "Nothing saved yet." : "Nothing matches these filters.", { className: "empty" })]));
    $("more").hidden = list.length <= limit;
  }

  function gallery(l) {
    const box = el("div", "", { className: "gallery" });
    const main = el("div", "", { className: "stage" });
    const thumbs = el("div", "", { className: "thumbs" });
    const show = (view, thumb) => {
      main.replaceChildren(picture(l, view));
      thumbs.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b === thumb));
    };
    ["Night", "Close up", "Sunset"].forEach((name, view) => {
      const b = button("", "", () => show(view, b));
      b.setAttribute("aria-label", name);
      b.append(picture(l, view));
      thumbs.append(b);
    });
    /* Zoom follows the pointer. On touch, a tap zooms and a second tap returns. */
    main.addEventListener("pointermove", (e) => {
      const r = main.getBoundingClientRect();
      main.style.setProperty("--x", `${((e.clientX - r.left) / r.width) * 100}%`);
      main.style.setProperty("--y", `${((e.clientY - r.top) / r.height) * 100}%`);
    });
    main.onclick = () => main.classList.toggle("zoomed");
    main.onpointerleave = () => main.classList.remove("zoomed");
    const video = Media.config.video[l.channel];
    let motion;
    if (video) motion = el("video", "", { src: video, controls: true, muted: true, playsInline: true, preload: "none" });
    else {
      motion = button("Play preview", "", () => {
        const on = main.classList.toggle("playing");
        motion.textContent = on ? "Pause preview" : "Play preview";
      });
    }
    box.append(main, thumbs, motion);
    show(0, thumbs.firstChild);
    return box;
  }

  function qtyPicker(value, onChange) {
    const box = el("div", "", { className: "qty" });
    const input = el("input", "", { type: "number", min: 1, max: 999, value });
    input.setAttribute("aria-label", "Quantity");
    const set = (n) => { input.value = Math.min(999, Math.max(1, Math.floor(n) || 1)); onChange(+input.value); };
    const less = button("−", "", () => set(+input.value - 1));
    less.setAttribute("aria-label", "Less");
    const more = button("+", "", () => set(+input.value + 1));
    more.setAttribute("aria-label", "More");
    input.onchange = () => set(+input.value);
    box.append(less, input, more);
    return box;
  }

  function info(l, full) {
    const box = el("div", "", { className: "info" });
    let qty = 1;
    const total = el("p", "", { className: "soft" });
    const update = () => (total.textContent = `Total: ${money(NightSky.fees(l.price * qty).customerPays)} including the 5% fee`);
    update();
    const price = el("p", "", { className: "price big" });
    price.append(el("b", money(l.price)), el("span", ` / ${l.unit}`));
    const dl = el("dl");
    facts(l).forEach(([k, v]) => dl.append(el("dt", k), el("dd", v)));
    const actions = el("div", "", { className: "actions" });
    actions.append(
      button("Add to basket", "primary", () => add(String(l.id), qty)),
      button("Book now", "", () => { add(String(l.id), qty); $("quick").close(); location.hash = "basket"; }),
      button("Save", "", () => toggleWish(l.id)));
    box.append(own(el(full ? "h1" : "h2", l.name)), price);
    box.append(el("p", l.example ? "Example placement. It shows how the page works and cannot be ordered." : "Listed by an approved media owner. The owner reviews your ad before you pay.", { className: "tag" }));
    box.append(qtyPicker(1, (n) => { qty = n; update(); }), total, actions, dl);
    return box;
  }

  function quickView(l) {
    const wrap = el("div", "", { className: "split" });
    wrap.append(picture(l, 0), info(l, false));
    const details = el("a", "Full details", { href: `#p/${l.id}` });
    details.onclick = () => $("quick").close();
    $("quickBody").replaceChildren(wrap, details);
    $("quick").showModal();
  }

  function drawDetail(l) {
    recent = [String(l.id)].concat(recent.filter((x) => x !== String(l.id))).slice(0, 5);
    write("ns-recent", recent);
    const top = el("div", "", { className: "split" });
    top.append(gallery(l), info(l, true));
    const parts = [el("a", "← All placements", { href: "#" }), top];
    const row = (title, list) => {
      if (!list.length) return;
      const ul = el("ul", "", { className: "grid" });
      ul.append(...list.slice(0, 3).map(card));
      parts.push(el("h2", title), ul);
    };
    parts.push(el("h2", "Before you book"), el("p", "Send your Uzbek ad text. The owner approves it or asks for changes. You pay only after approval, and payment is simulated in this test version. You can cancel before paying."),
      el("p", "There are no reviews yet. Reviews will appear only from people who completed an order.", { className: "soft" }));
    row("Similar placements", listings.filter((x) => x.channel === l.channel && x.id !== l.id));
    row("Recently viewed", recent.slice(1).map(byId).filter(Boolean));
    $("detail").replaceChildren(...parts);
  }

  function lineItem({ l, qty }) {
    const li = el("li", "", { className: "line" });
    const name = el("a", l.name, { href: `#p/${l.id}` });
    name.onclick = () => $("drawer").close();
    const text = el("div");
    text.append(own(name), el("p", `${money(l.price)} / ${l.unit}`, { className: "soft" }),
      qtyPicker(qty, (n) => setQty(String(l.id), n)), button("Remove", "link", () => setQty(String(l.id), 0)));
    li.append(picture(l, 0), text);
    return li;
  }

  function totals() {
    const dl = el("dl", "", { className: "totals" });
    const sum = subtotal();
    dl.append(el("dt", "Subtotal"), el("dd", money(sum)), el("dt", "Service fee, 5%"), el("dd", money(sum * 0.05)),
      el("dt", "Total"), el("dd", money(NightSky.fees(sum).customerPays)));
    return dl;
  }

  function drawDrawer() {
    const items = inBasket();
    const go = el("a", "Go to basket", { href: "#basket", className: "btn primary" });
    go.onclick = () => $("drawer").close();
    $("drawerBody").replaceChildren(...(items.length
      ? [Object.assign(el("ul", "", { className: "lines" })), totals(), go]
      : [el("p", "Your basket is empty.")]));
    if (items.length) $("drawerBody").querySelector("ul").append(...items.map(lineItem));
  }

  function drawBasket() {
    const items = inBasket();
    if (!items.length) {
      return $("basket").replaceChildren(el("h1", "Your basket"), el("p", "Your basket is empty."), el("a", "Continue browsing", { href: "#", className: "btn primary" }));
    }
    const lines = el("ul", "", { className: "lines" });
    lines.append(...items.map(lineItem));
    const form = el("form", "", { className: "checkout" });
    form.innerHTML = '<h2>Your ad</h2><label>Ad text or video script in Uzbek <textarea id="coUz" rows="4" required></textarea></label>' +
      '<label>Russian translation (optional) <textarea id="coRu" rows="3"></textarea></label><ul id="coIssues" class="issues"></ul>';
    const real = items.every((x) => !x.l.example);
    form.append(totals());
    if (!real) form.append(el("p", "Your basket has example placements. Remove them to send an order.", { className: "tag" }));
    if (!user) form.append(el("p", "Log in as an advertiser to send this for review.", { className: "tag" }), el("a", "Log in", { href: "live.html#login", className: "btn" }));
    const send = el("button", "Send for review", { className: "primary", disabled: !user || !real });
    form.append(send, el("a", "Continue browsing", { href: "#", className: "btn" }));
    form.onsubmit = async (e) => {
      e.preventDefault();
      const ad = { textUz: form.querySelector("#coUz").value.trim(), textRu: form.querySelector("#coRu").value.trim() };
      const issues = items.flatMap((x) => Flow.checkAd(Object.assign({ channel: x.l.channel }, ad)));
      form.querySelector("#coIssues").replaceChildren(...[...new Set(issues.map((i) => i.msg))].map((m) => el("li", m)));
      if (!ad.textUz || issues.some((i) => i.level === "block")) return toast("Fix the listed problems first.");
      send.disabled = true;
      let sent = 0;
      for (const { l, qty } of items) {
        const made = await db.from("orders").insert({ listing_id: l.id, qty, text_uz: ad.textUz, text_ru: ad.textRu }).select("id").single();
        const moved = made.error ? made : await db.from("orders").update({ status: "in_review" }).eq("id", made.data.id);
        if (moved.error) { toast(moved.error.message); break; }
        delete basket[l.id];
        sent++;
      }
      write("ns-basket", basket);
      counts();
      if (sent === items.length) {
        $("basket").replaceChildren(el("h1", "Sent for review"), el("p", "The owners will approve your ad or ask for changes."), el("a", "Follow your orders", { href: "live.html#orders", className: "btn primary" }));
      } else drawBasket();
    };
    $("basket").replaceChildren(el("h1", "Your basket"), lines, form);
  }

  function showCompare() {
    const chosen = [...compare].map(byId).filter(Boolean);
    const table = el("table");
    const row = (label, values, tag = "td") => {
      const tr = el("tr");
      tr.append(el("th", label), ...values.map((v) => el(tag, v)));
      table.append(tr);
    };
    row("Name", chosen.map((l) => l.name));
    row("Price", chosen.map((l) => `${money(l.price)} / ${l.unit}`));
    ["Channel", "Platform", "Format", "On air", "Viewers (owner's figure)"].forEach((k) =>
      row(k, chosen.map((l) => (facts(l).find(([name]) => name === k) || [k, "-"])[1])));
    $("quickBody").replaceChildren(el("h2", "Compare"), table);
    $("quick").showModal();
  }

  function route() {
    let hash = location.hash.slice(1);
    if (hash.startsWith("c/")) { /* a link to one channel: set the filter, then tidy the address */
      $("fChannel").value = hash.slice(2);
      history.replaceState(null, "", location.pathname);
      hash = "";
      setTimeout(() => $("catalog").scrollIntoView());
    }
    const item = hash.startsWith("p/") ? byId(hash.slice(2)) : null;
    const view = item ? "detail" : hash === "basket" ? "basket" : "catalog";
    ["catalog", "detail", "basket"].forEach((id) => ($(id).hidden = id !== view));
    $("hero").hidden = view !== "catalog" || hash === "saved";
    if (view === "detail") drawDetail(item);
    else if (view === "basket") drawBasket();
    else drawGrid();
  }

  async function connect() {
    const config = window.NIGHTSKY_CONFIG;
    if (!window.supabase || !config) return;
    db = window.supabase.createClient(config.url, config.key, { auth: { flowType: "implicit" } });
    const { data } = await db.auth.getSession();
    user = data.session && data.session.user;
    if (!user) return;
    const found = await db.from("listings").select("*").order("id", { ascending: false });
    if (found.error || !found.data.length) return;
    listings = found.data;
    $("exampleNote").hidden = true;
    counts(); drawDrawer(); route();
  }

  ["search", "fChannel", "fMax", "fSort"].forEach((id) => $(id).addEventListener("input", () => {
    limit = 6;
    if (location.hash && location.hash !== "#saved") location.hash = "";
    drawGrid();
  }));
  $("more").onclick = () => { limit += 6; drawGrid(); };
  $("basketBtn").onclick = () => { drawDrawer(); $("drawer").showModal(); };
  $("compareBtn").onclick = showCompare;
  document.querySelectorAll("dialog").forEach((d) => d.addEventListener("click", (e) => { if (e.target === d || e.target.closest(".close")) d.close(); }));
  document.querySelectorAll("[data-channel]").forEach((b) => (b.onclick = () => {
    $("fChannel").value = b.dataset.channel;
    drawGrid();
    $("catalog").scrollIntoView({ behavior: "smooth" });
  }));
  document.querySelectorAll("[data-art]").forEach((s) => (s.innerHTML = Media.art(s.dataset.art, +s.dataset.view || 0)));
  if (Media.config.hero.video) {
    const film = el("video", "", { src: Media.config.hero.video, poster: Media.config.hero.poster || "", muted: true, loop: true, playsInline: true, controls: true });
    document.querySelector(".hero-art").replaceChildren(film);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) film.play().catch(() => {});
  }
  window.addEventListener("hashchange", () => { window.scrollTo(0, 0); route(); });

  counts();
  route();
  connect().catch(() => toast("Could not reach the server. Showing examples."));
})();
