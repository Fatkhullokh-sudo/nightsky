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
  if (!url || !key) return say("Not connected yet. Add your Supabase URL and publishable key to js/config.js.");

  /* Refuse to run with a secret key, which would bypass every access rule. */
  function isSecret(k) {
    if (k.startsWith("sb_secret_")) return true;
    try { return JSON.parse(atob(k.split(".")[1])).role === "service_role"; } catch (e) { return false; }
  }
  if (isSecret(key)) return say("This is a SECRET key. Remove it now and reset it in Supabase. Use the publishable key.");
  if (!window.supabase) return say("Could not load the Supabase library. Check your connection.");

  const db = window.supabase.createClient(url, key);
  let user = null;
  let profile = null;

  /* Show the database's own message when something is refused. */
  async function run(query) {
    const { data, error } = await query;
    if (error) { say(error.message); throw error; }
    say("");
    return data;
  }

  function show(ids) {
    ["auth", "setup", "newListing", "create", "ordersBox"].forEach((id) => ($(id).hidden = !ids.includes(id)));
    $("logout").hidden = !user;
  }

  async function start() {
    const { data } = await db.auth.getSession();
    user = data.session ? data.session.user : null;
    $("who").textContent = "";
    $("list").replaceChildren();
    if (!user) return show(["auth"]);
    profile = await run(db.from("profiles").select("*").eq("id", user.id).maybeSingle());
    if (!profile) return show(["setup"]);
    $("who").textContent = `${profile.name} (${profile.role})`;
    if (profile.role === "partner") {
      if (!profile.approved) {
        show([]);
        return say("Your partner account is waiting for approval.");
      }
      show(["newListing", "ordersBox"]);
    } else {
      show(["create", "ordersBox"]);
      const listings = await run(db.from("listings").select("*").order("id"));
      $("listing").replaceChildren(...listings.map((l) =>
        el("option", `${l.name}, ${l.channel} (${money(l.price)} per ${l.unit})`, { value: l.id })));
    }
    await loadOrders();
  }

  async function loadOrders() {
    const orders = await run(db.from("orders")
      .select("*, listings(name, channel, unit), order_events(id, status, note)")
      .order("id", { ascending: false }));
    $("list").replaceChildren(...(orders.length ? orders.map(card) : [el("li", "No orders yet.")]));
  }

  function card(o) {
    const li = el("li");
    li.append(el("strong", `${o.listings.name}, quantity ${o.qty}, ${money(o.cost)} plus 5% fee: ${o.status.replace("_", " ")}`));
    li.append(el("p", o.text_uz));
    if (o.text_ru) li.append(el("p", o.text_ru));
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
      unit: $("lunit").value.trim(), price: +$("lprice").value,
    }));
    $("lname").value = "";
    say("Listing added.");
  };
  $("addOrder").onclick = async () => {
    await run(db.from("orders").insert({
      listing_id: +$("listing").value, qty: +$("qty").value,
      text_uz: $("textUz").value, text_ru: $("textRu").value, link: $("link").value.trim(),
    }));
    ["textUz", "textRu", "link"].forEach((id) => ($(id).value = ""));
    await loadOrders();
  };

  start();
})();
