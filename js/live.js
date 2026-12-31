(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const say = (text) => ($("message").textContent = text || "");
  const money = (n) => "$" + Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text || "" }, props);
  const BUTTONS = {
    in_review: "Send for review", cancelled: "Cancel", approved: "Approve", changes_requested: "Request changes",
    paid: "Pay (simulated)", live: "Mark as live", proof_sent: "Send proof", completed: "Confirm and close",
  };

  const { url, key } = window.NIGHTSKY_CONFIG;
  if (!url || !key) { $("boot").hidden = true; return say("Not connected yet. Add your Supabase URL and publishable key to js/config.js."); }

  /* Refuse to run with a secret key, which would bypass every access rule. */
  function isSecret(k) {
    if (k.startsWith("sb_secret_")) return true;
    try { return JSON.parse(atob(k.split(".")[1])).role === "service_role"; } catch (e) { return false; }
  }
  if (isSecret(key)) return say("This is a SECRET key. Remove it now and reset it in Supabase. Use the publishable key.");
  if (!window.supabase) { $("boot").hidden = true; return say("Could not load the Supabase library. Check your connection."); }

  /* Read the address before the library clears it: did the person come from a reset email? */
  const arrived = new URLSearchParams(location.hash.slice(1));
  let recovering = arrived.get("type") === "recovery";
  const db = window.supabase.createClient(url, key);
  db.auth.onAuthStateChange((event) => {
    if (event !== "PASSWORD_RECOVERY") return;
    recovering = true;
    setTimeout(start, 0); /* calling Supabase directly inside this callback can hang */
  });
  let user = null;
  let profile = null;
  let listings = [];
  let picked = null;
  let seen = "";
  let allOrders = [];

  /* Order stages shown as a progress line. */
  const STAGES = ["draft", "in_review", "approved", "paid", "live", "proof_sent", "completed"];

  /* Show the database's own message when something is refused. */
  async function run(query) {
    const { data, error } = await query;
    if (error) { say(error.message); throw error; }
    say("");
    return data;
  }

  function show(ids) {
    $("boot").hidden = true;
    ["auth", "reset", "setup", "waiting", "overview", "home", "channelBox", "stats", "chartBox", "mine", "newListing", "create", "requestForm", "requestsBox", "chatBox", "profileBox", "ordersBox", "analyticsBox", "advisorBox", "referralBox"].forEach((id) => ($(id).hidden = !ids.includes(id)));
    $("logout").hidden = !user;
    document.body.classList.toggle("signed-out", !user);
    Tabs.enable(ids.includes("ordersBox"));
  }

  async function start() {
    const { data } = await db.auth.getSession();
    user = data.session ? data.session.user : null;
    profile = null;
    seen = "";
    picked = null;
    Extras.reset();
    Overview.reset();
    Notify.stop();
    Settings.privacy(null);
    $("who").textContent = "";
    $("list").replaceChildren();
    if (!user) return show(["auth"]);
    if (recovering) return show(["reset"]);
    $("loading").hidden = false;
    try {
      profile = await run(db.from("profiles").select("*").eq("id", user.id).maybeSingle());
      if (!profile) return show(["setup"]);
      $("who").textContent = `${profile.name} (${profile.role === "partner" ? "media owner" : "advertiser"})`;
      if (profile.role === "partner") {
        if (!profile.approved) return show(["waiting"]);
        show(["overview", "home", "channelBox", "stats", "chartBox", "mine", "newListing", "requestsBox", "chatBox", "ordersBox", "profileBox", "analyticsBox", "advisorBox", "referralBox"]);
      } else {
        show(["overview", "home", "channelBox", "stats", "chartBox", "create", "requestForm", "requestsBox", "chatBox", "ordersBox", "profileBox", "analyticsBox", "advisorBox", "referralBox"]);
      }
      $("homeMarket").textContent = profile.role === "partner" ? "Your listings" : "Place an ad";
      Notify.start(user.id, profile.role);
      Overview.who(profile.role, user.id);
      Advisor.start(db, () => listings);
      await Referrals.start(db, say, user.id, profile.role);
      await Analytics.start(db, say);
      await loadListings();
      await loadOrders();
      await Extras.start({ db, run, say, user, profile, picked: () => picked }, listings);
    } finally {
      $("loading").hidden = true;
    }
  }

  function tile(label, value, tag = "div") {
    const t = el(tag, "", { className: "tile" });
    t.append(el("b", value), el("span", label));
    return t;
  }

  async function loadListings() {
    let query = db.from("listings").select("*");
    if (profile.role === "partner") query = query.eq("partner_id", user.id);
    listings = await run(query.order("id"));
    Extras.setListings(listings);
    if (profile.role === "partner") {
      $("myListings").replaceChildren(...(listings.length
        ? listings.map((l) => tile(Extras.describe(l), money(l.price)))
        : [el("p", "No listings yet. Add your first one below.")]));
      return;
    }
    const kinds = [...new Set(listings.map((l) => l.channel))];
    const chosen = kinds.includes($("filter").value) ? $("filter").value : "";
    $("filter").replaceChildren(el("option", "All types", { value: "" }), ...kinds.map((k) => el("option", k, { value: k })));
    $("filter").value = chosen;
    renderPicker();
  }

  function renderPicker() {
    const shown = listings.filter((l) => !$("filter").value || l.channel === $("filter").value);
    if (!shown.some((l) => l.id === picked)) picked = shown.length ? shown[0].id : null;
    $("ownerCard").hidden = true;
    $("picker").replaceChildren(...(shown.length ? shown.map((l) => {
      const t = tile(Extras.describe(l), money(l.price), "button");
      t.type = "button";
      t.classList.toggle("on", l.id === picked);
      t.onclick = () => {
        picked = l.id;
        [...$("picker").children].forEach((c) => c.classList.toggle("on", c === t));
        preview();
      };
      return t;
    }) : [el("p", "No placements yet. A media owner needs to add one.")]));
    preview();
  }

  function preview() {
    const l = listings.find((x) => x.id === picked);
    const qty = +$("qty").value;
    $("qtyOut").textContent = qty;
    $("total").textContent = l ? `Total: ${money(l.price * qty * 1.05)} including the 5% fee` : "";
    const issues = Flow.checkAd({ textUz: $("textUz").value, textRu: $("textRu").value, channel: l && l.channel });
    $("issues").replaceChildren(...issues.map((i) => el("li", `${i.level === "block" ? "Blocked" : "Check"}: ${i.msg}`)));
  }

  /* Count up to a number so changes are visible. */
  function countUp(node, to, format) {
    const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, Math.max(0, (t - t0) / 700));
      node.textContent = format(Math.round(to * k));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function dashboard(orders) {
    const active = orders.filter((o) => !["cancelled", "completed"].includes(o.status));
    const waiting = orders.filter((o) => Flow.actions(o.status, profile.role).some((a) => a !== "cancelled"));
    const paid = orders.filter((o) => ["paid", "live", "proof_sent", "completed"].includes(o.status));
    const sum = (list, k) => list.reduce((a, o) => a + Number(o[k]), 0);
    const items = [
      ["Active orders", active.length, String],
      ["Waiting for you", waiting.length, String],
      [profile.role === "partner" ? "Paid to you (before fee)" : "Spent (before fee)", sum(paid, "cost"), money],
      ["Leads", sum(orders, "leads"), String],
    ];
    $("stats").replaceChildren(...items.map(([label, value, format]) => {
      const t = tile(label, format(0));
      countUp(t.firstChild, value, format);
      return t;
    }));
    const by = STAGES.map((s) => [s, sum(orders.filter((o) => o.status === s), "cost")]).filter(([, v]) => v > 0);
    const max = Math.max(1, ...by.map(([, v]) => v));
    $("chart").replaceChildren(...(by.length ? by.map(([s, v]) => {
      const row = el("div");
      const bar = el("div", "", { className: "bar" });
      bar.style.width = `${(v / max) * 100}%`;
      row.append(el("p", `${s.replace("_", " ")}: ${money(v)}`), bar);
      return row;
    }) : [el("p", "Your chart appears after the first order.")]));
  }

  function channelReport(orders) {
    const by = Object.entries(Flow.totals(orders.map((o) => ({
      status: o.status, channel: o.listings.channel, cost: Number(o.cost), views: o.views, leads: o.leads,
    }))));
    const max = Math.max(1, ...by.map(([, v]) => v.spend));
    $("channels").replaceChildren(...(by.length ? by.map(([channel, v]) => {
      const row = el("div");
      const bar = el("div", "", { className: "bar" });
      bar.style.width = `${(v.spend / max) * 100}%`;
      row.append(el("p", `${channel}: ${money(v.spend)}, ${v.views} views, ${v.leads} leads` +
        (v.leads ? `, ${money(v.spend / v.leads)} per lead` : "")), bar);
      return row;
    }) : [el("p", "Results appear after the first paid order.")]));
  }

  async function loadOrders() {
    const orders = await run(db.from("orders")
      .select("*, listings(name, channel, unit), order_events(id, status, note, actor, at)")
      .order("id", { ascending: false }));
    seen = JSON.stringify(orders);
    render(orders);
  }

  function render(orders) {
    dashboard(orders);
    channelReport(orders);
    Tabs.badge("orders", orders.filter((o) => Flow.actions(o.status, profile.role).some((a) => a !== "cancelled")).length);
    Notify.set("orders", orders);
    Analytics.orders(orders);
    Referrals.orders(orders);
    Overview.orders(orders);
    allOrders = orders;
    drawOrders();
  }

  function drawOrders() {
    const status = $("ofStatus").value;
    const channel = $("ofChannel").value;
    const search = $("ofSearch").value.trim().toLowerCase();
    const shown = allOrders.filter((o) =>
      (!status ||
        (status === "mine" ? Flow.actions(o.status, profile.role).some((a) => a !== "cancelled")
          : status === "active" ? !["completed", "cancelled"].includes(o.status) : o.status === status)) &&
      (!channel || o.listings.channel === channel) &&
      (!search || `${o.id} ${o.listings.name} ${o.text_uz} ${o.text_ru}`.toLowerCase().includes(search)));
    if ($("ofSort").value === "old") shown.reverse();
    if ($("ofSort").value === "cost") shown.sort((a, b) => b.cost - a.cost);
    $("list").replaceChildren(...(shown.length ? shown.map(card)
      : [el("li", allOrders.length ? "Nothing matches these filters." : "No orders yet.")]));
  }

  /* Check for changes from the other side, without wiping anything being typed. */
  async function poll() {
    if (!user || !profile || recovering || document.hidden) return;
    if (profile.role === "partner" && !profile.approved) {
      const { data } = await db.from("profiles").select("*").eq("id", user.id).maybeSingle();
      if (data && data.approved) await start();
      return;
    }
    await Extras.poll();
    const box = $("list");
    const typing = box.contains(document.activeElement) ||
      [...box.querySelectorAll("input, textarea")].some((f) => f.value !== f.defaultValue);
    if (typing) return;
    const { data } = await db.from("orders")
      .select("*, listings(name, channel, unit), order_events(id, status, note, actor, at)")
      .order("id", { ascending: false });
    if (data && JSON.stringify(data) !== seen) {
      seen = JSON.stringify(data);
      render(data);
    }
  }

  function card(o) {
    const li = el("li");
    li.append(el("strong", `${o.listings.name}, quantity ${o.qty}, ${money(o.cost)} plus 5% fee: ${o.status.replace("_", " ")}`));
    const at = STAGES.indexOf(o.status === "changes_requested" ? "in_review" : o.status);
    if (at >= 0) {
      const line = el("div", "", { className: "steps", title: o.status.replace("_", " ") });
      STAGES.forEach((_, i) => line.append(el("i", "", { className: i < at || o.status === "completed" ? "done" : i === at ? "done now" : "" })));
      li.append(line);
    }
    li.append(el("p", o.text_uz));
    if (o.text_ru) li.append(el("p", o.text_ru));
    if (profile.role === "partner") li.append(Extras.contactButton(o.advertiser_id, "Show advertiser contacts"));
    if (/^https?:\/\//i.test(o.link)) li.append(el("a", "Open file", { href: o.link, target: "_blank", rel: "noopener" }));
    Flow.checkAd({ textUz: o.text_uz, textRu: o.text_ru, channel: o.listings.channel })
      .forEach((i) => li.append(el("p", `Check: ${i.msg} (art. ${i.article})`, { className: "hint" })));
    [...o.order_events].sort((a, b) => a.id - b.id).filter((h) => h.note)
      .forEach((h) => li.append(el("p", `Comment: ${h.note}`, { className: "hint" })));
    if (o.status === "proof_sent" || o.status === "completed") li.append(el("p", `${o.views} views, ${o.leads} leads`));

    const next = Flow.actions(o.status, profile.role);
    const editable = profile.role === "advertiser" && ["draft", "changes_requested"].includes(o.status);
    const uz = el("textarea", "", { value: o.text_uz, rows: 3 });
    const ru = el("textarea", "", { value: o.text_ru, rows: 3 });
    if (editable) li.append(el("p", "Edit the text (Uzbek, then Russian):"), uz, ru);
    const note = el("input", "", { placeholder: "Comment or proof link" });
    if (next.includes("changes_requested") || next.includes("proof_sent")) li.append(note);
    const views = el("input", "", { type: "number", min: 0, placeholder: "Views" });
    const leads = el("input", "", { type: "number", min: 0, placeholder: "Leads" });
    if (next.includes("proof_sent")) li.append(views, leads);

    next.forEach((status) => li.append(el("button", BUTTONS[status], {
      onclick: async () => {
        const patch = { status };
        if (editable) Object.assign(patch, { text_uz: uz.value, text_ru: ru.value });
        if (status === "in_review" &&
            Flow.checkAd({ textUz: patch.text_uz, textRu: patch.text_ru, channel: o.listings.channel }).some((i) => i.level === "block"))
          return say("Fix the blocked items: an Uzbek text is required, and some goods cannot be advertised.");
        if (status === "changes_requested" || status === "proof_sent") patch.note = note.value.trim();
        if (status === "proof_sent") {
          patch.views = Math.max(0, Math.floor(+views.value || 0));
          patch.leads = Math.max(0, Math.floor(+leads.value || 0));
        }
        await run(db.from("orders").update(patch).eq("id", o.id).select().single());
        await loadOrders();
      },
    })));
    return li;
  }

  const credentials = () => ({ email: $("email").value.trim(), password: $("password").value });
  $("login").onclick = async () => { await run(db.auth.signInWithPassword(credentials())); await start(); };
  $("signup").onclick = async () => {
    const data = await run(db.auth.signUp(credentials()));
    if (!data.session) return say("Check your email to confirm, then log in here.");
    await start();
  };
  $("forgot").onclick = async () => {
    /* Answer right under the button, where the person is looking. */
    const tell = (text) => ($("forgotMsg").textContent = text);
    const email = $("email").value.trim();
    if (!email) {
      $("email").focus();
      return tell("Type your email in the box above, then press this again.");
    }
    $("forgot").disabled = true;
    tell("Sending...");
    try {
      const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      tell(error ? `Could not send: ${error.message}` : "If that email has an account, a reset link is on its way. Check spam too.");
    } catch (e) {
      tell("Could not reach the server. Check your connection and try again.");
    } finally {
      $("forgot").disabled = false;
    }
  };
  $("savePassword").onclick = async () => {
    const password = $("newPassword").value;
    if (password.length < 6) return say("Use at least 6 characters.");
    if (password !== $("repeatPassword").value) return say("The two passwords do not match.");
    await run(db.auth.updateUser({ password }));
    recovering = false;
    $("newPassword").value = $("repeatPassword").value = "";
    await start();
    say("Password changed. You are logged in.");
  };
  $("logout").onclick = async () => { await db.auth.signOut(); await start(); };
  $("refresh").onclick = loadOrders;
  $("saveProfile").onclick = async () => {
    const name = $("name").value.trim();
    if (!name) return say("Enter your name.");
    await run(db.from("profiles").insert({ id: user.id, name, role: $("role").value }));
    await start();
  };
  $("addListing").onclick = async () => {
    await run(db.from("listings").insert({
      partner_id: user.id, name: $("lname").value.trim(), channel: $("lchannel").value,
      unit: $("lunit").value, price: +$("lprice").value, ...Extras.listingFields(),
    }));
    $("lname").value = "";
    await loadListings();
    say("Listing added.");
  };
  $("addOrder").onclick = async () => {
    await run(db.from("orders").insert({
      listing_id: picked, qty: +$("qty").value,
      text_uz: $("textUz").value, text_ru: $("textRu").value, link: $("link").value.trim(),
    }));
    ["textUz", "textRu", "link"].forEach((id) => ($(id).value = ""));
    preview();
    await loadOrders();
    Tabs.go("orders");
    say("Draft saved. Send it for review.");
  };

  $("filter").addEventListener("change", renderPicker);
  ["ofSearch", "ofStatus", "ofChannel", "ofSort"].forEach((id) => $(id).addEventListener("input", drawOrders));
  ["qty", "textUz", "textRu"].forEach((id) => $(id).addEventListener("input", preview));
  setInterval(poll, 8000);
  start().then(() => {
    if (arrived.get("error_description")) say(`${arrived.get("error_description")}. Ask for a new link.`);
  });
})();
