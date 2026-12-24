/* Ad formats, chat and the request board. Used by live.js. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text || "" }, props);
  const money = (n) => "$" + Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });

  /* channel -> format -> what one unit is. Bloggers also depend on the platform. */
  const FORMATS = {
    Blogger: {
      Instagram: { "Story": "story", "Stories series": "series", "Photo post": "post", "Carousel": "post", "Reel": "video" },
      Telegram: { "Post": "post", "Photo post": "post", "Video post": "post", "Pinned post": "day" },
      YouTube: { "Integrated mention": "video", "Dedicated video": "video", "Short": "video" },
      TikTok: { "Video": "video", "Live mention": "stream" },
    },
    Telegram: { "Post": "post", "Photo post": "post", "Video post": "post", "Pinned post": "day" },
    TV: { "30-second spot": "airing", "Per minute": "minute", "Sponsored segment": "segment" },
    Radio: { "30-second spot": "airing", "Per minute": "minute" },
    Billboard: { "Static banner": "day", "Video on screen": "day" },
    Bus: { "Full wrap": "month", "Side banner": "month", "Rear banner": "month", "Inside poster": "month", "Inside screen video": "day" },
  };
  const formatsNow = () => {
    const f = FORMATS[$("lchannel").value];
    return $("lchannel").value === "Blogger" ? f[$("lplatform").value] : f;
  };

  const describe = (l) => [l.name, l.channel, l.platform, l.format, l.time_slot,
    l.audience ? `about ${Number(l.audience).toLocaleString("en-US")} viewers (owner's figure)` : "",
    `per ${l.unit}`].filter(Boolean).join(", ");

  /* A list of someone's social channels; remove buttons only on your own. */
  function channelItems(channels, onRemove) {
    return channels.map((c) => {
      const li = el("li", `${c.platform}, ${Number(c.followers).toLocaleString("en-US")} followers (their figure) `);
      if (/^https?:\/\//i.test(c.link)) li.append(el("a", "Open", { href: c.link, target: "_blank", rel: "noopener" }));
      if (onRemove) li.append(el("button", "Remove", { onclick: () => onRemove(c) }));
      return li;
    });
  }

  async function loadSocials() {
    const partner = ctx.profile.role === "partner";
    $("socialBox").hidden = !partner;
    if (!partner) return;
    const mine = await ctx.run(ctx.db.from("social_channels").select("*").eq("partner_id", ctx.user.id).order("id"));
    const rows = channelItems(mine, async (c) => {
      await ctx.run(ctx.db.from("social_channels").delete().eq("id", c.id));
      await loadSocials();
    });
    $("socials").replaceChildren(...(rows.length ? rows : [el("li", "No channels added yet.")]));
  }

  let ctx = null;
  let listings = [];
  let thread = null; /* { listing_id, advertiser_id } */
  let messages = [];
  let seen = "";
  let board = []; /* last loaded requests */

  function fillFormats() {
    $("platformBox").hidden = $("lchannel").value !== "Blogger";
    const formats = formatsNow();
    $("lformat").replaceChildren(...Object.keys(formats).map((f) => el("option", f)));
    $("lunit").value = formats[$("lformat").value];
    $("slotBox").hidden = !["TV", "Radio"].includes($("lchannel").value);
  }

  function listingFields() {
    const timed = !$("slotBox").hidden;
    const from = $("lfrom").value;
    const to = $("lto").value;
    return {
      platform: $("lchannel").value === "Blogger" ? $("lplatform").value : "",
      format: $("lformat").value,
      time_slot: timed && from && to ? `${from} to ${to}` : "",
      audience: Math.max(0, Math.floor(+$("laudience").value || 0)),
    };
  }

  async function load() {
    const [msgs, requests] = await Promise.all([
      ctx.run(ctx.db.from("messages").select("*").order("id")),
      ctx.run(ctx.db.from("ad_requests").select("*").order("id", { ascending: false })),
    ]);
    render(msgs, requests);
  }

  function render(msgs, requests) {
    seen = JSON.stringify([msgs, requests]);
    messages = msgs;
    board = requests;
    Notify.set("messages", msgs);
    Notify.set("requests", requests);
    renderThreads();
    renderChat();
    renderRequests(requests);
    renderActivity(requests);
  }

  const key = (t) => `${t.listing_id}|${t.advertiser_id}`;
  const listingName = (id) => {
    const l = listings.find((x) => x.id === id);
    return l ? `${l.name}${l.format ? `, ${l.format}` : ""}` : `Listing ${id}`;
  };
  function threadTitle(t) {
    if (ctx.profile.role === "advertiser") return listingName(t.listing_id);
    const from = messages.find((m) => key(m) === key(t) && m.sender === t.advertiser_id);
    return `${from ? from.sender_name : "Advertiser"} about ${listingName(t.listing_id)}`;
  }

  function open(t) {
    thread = { listing_id: t.listing_id, advertiser_id: t.advertiser_id };
    renderThreads();
    renderChat();
    Tabs.go("chat");
  }

  function renderThreads() {
    const all = new Map(messages.map((m) => [key(m), m]));
    if (thread && !all.has(key(thread))) all.set(key(thread), thread);
    $("threads").replaceChildren(...(all.size ? [...all.values()].map((t) => {
      const b = el("button", threadTitle(t), { type: "button", className: "tile" });
      b.classList.toggle("on", Boolean(thread) && key(thread) === key(t));
      b.onclick = () => open(t);
      return b;
    }) : [el("p", ctx.profile.role === "advertiser" ? "Pick a placement, then press Chat with the owner." : "No conversations yet.")]));
  }

  function renderChat() {
    $("chat").hidden = !thread;
    if (!thread) return;
    const rows = messages.filter((m) => key(m) === key(thread)).map((m) => {
      const bubble = el("div", "", { className: m.sender === ctx.user.id ? "msg mine" : "msg" });
      bubble.append(el("small", `${m.sender_name}, ${new Date(m.at).toLocaleString()}`), el("div", m.body));
      return bubble;
    });
    $("chatLog").replaceChildren(...(rows.length ? rows : [el("p", "Say hello and ask your question.")]));
    $("chatLog").scrollTop = $("chatLog").scrollHeight;
  }

  async function send() {
    const body = $("chatText").value.trim();
    if (!thread || !body) return;
    await ctx.run(ctx.db.from("messages").insert(Object.assign({ body }, thread)));
    $("chatText").value = "";
    await load();
  }

  /* The signed-in person's own actions, newest first. */
  async function renderActivity(requests) {
    const events = await ctx.run(ctx.db.from("order_events").select("*").eq("actor", ctx.user.id).order("id", { ascending: false }));
    const items = [
      ...events.map((e) => [e.at, `Order ${e.order_id}: moved to ${e.status.replace("_", " ")}`]),
      ...messages.filter((m) => m.sender === ctx.user.id).map((m) => [m.at, `Message about ${listingName(m.listing_id)}`]),
      ...requests.filter((r) => r.advertiser_id === ctx.user.id).map((r) => [r.created_at, `Posted request "${r.title}"`]),
    ].sort((a, b) => new Date(b[0]) - new Date(a[0])).slice(0, 10);
    $("activity").replaceChildren(...(items.length
      ? items.map(([at, text]) => el("li", `${text} (${new Date(at).toLocaleString()})`))
      : [el("li", "Nothing yet.")]));
  }

  let contact = {};
  async function fillProfile() {
    ["name", "city", "bio", "link"].forEach((k) => ($(`p${k}`).value = ctx.profile[k] || ""));
    contact = (await ctx.run(ctx.db.from("contacts").select("*").eq("user_id", ctx.user.id).maybeSingle())) || {};
    $("pphone").value = contact.phone || "";
    $("ptelegram").value = contact.telegram ? `@${contact.telegram}` : "";
    Settings.privacy({ role: ctx.profile.role, values: contact, save: (patch) => saveContact(patch) });
  }

  async function saveContact(patch) {
    const row = Object.assign({ user_id: ctx.user.id }, patch);
    await ctx.run(ctx.db.from("contacts").upsert(row, { onConflict: "user_id" }));
    Object.assign(contact, row);
    ctx.say("Settings saved.");
  }

  /* Phone and Telegram of another person, as far as they allow it. */
  async function contactNodes(id) {
    const rows = await ctx.run(ctx.db.rpc("contact_of", { other: id }));
    const c = (rows && rows[0]) || {};
    const nodes = [];
    if (c.phone) nodes.push(el("a", c.phone, { href: `tel:${c.phone.replace(/[^+\d]/g, "")}` }));
    if (c.telegram) nodes.push(el("a", `@${c.telegram}`, { href: `https://t.me/${c.telegram}`, target: "_blank", rel: "noopener" }));
    if (!nodes.length) return [el("p", "No contacts shared. Use the chat.", { className: "hint" })];
    const p = el("p", "", { className: "contacts" });
    p.append(...nodes);
    return [p];
  }

  function contactButton(id, label) {
    const box = el("div");
    box.append(el("button", label, {
      type: "button", className: "linklike",
      onclick: async () => box.replaceChildren(...(await contactNodes(id))),
    }));
    return box;
  }

  $("updateProfile").onclick = async () => {
    const patch = {};
    ["name", "city", "bio", "link"].forEach((k) => (patch[k] = $(`p${k}`).value.trim()));
    if (!patch.name) return ctx.say("Enter your name.");
    await ctx.run(ctx.db.from("profiles").update(patch).eq("id", ctx.user.id).select().single());
    Object.assign(ctx.profile, patch);
    const phone = $("pphone").value.trim();
    const telegram = $("ptelegram").value.trim().replace(/^(https?:\/\/)?t\.me\//i, "").replace(/^@/, "");
    if (phone && !/^\+?[0-9 ()-]{7,20}$/.test(phone)) return ctx.say("Check the phone number.");
    if (telegram && !/^[A-Za-z0-9_]{5,32}$/.test(telegram)) return ctx.say("A Telegram username has 5 to 32 letters, numbers or underscores.");
    await saveContact({ phone, telegram });
    ctx.say("Profile saved.");
  };

  $("viewOwner").onclick = async () => {
    const l = listings.find((x) => x.id === (ctx && ctx.picked()));
    if (!l) return ctx.say("Pick a placement first.");
    const p = await ctx.run(ctx.db.from("profiles").select("*").eq("id", l.partner_id).maybeSingle());
    const card = $("ownerCard");
    card.hidden = !p;
    if (!p) return;
    card.replaceChildren(el("strong", p.name), el("p", p.city), el("p", p.bio || "No description yet."), ...(await contactNodes(l.partner_id)));
    if (/^https?:\/\//i.test(p.link)) card.append(el("a", "Visit page", { href: p.link, target: "_blank", rel: "noopener" }));
    const channels = await ctx.run(ctx.db.from("social_channels").select("*").eq("partner_id", l.partner_id).order("id"));
    if (channels.length) {
      const ul = el("ul");
      ul.append(...channelItems(channels));
      card.append(ul);
    }
  };

  function renderRequests(requests) {
    const partner = ctx.profile.role === "partner";
    const status = $("rfStatus").value;
    const min = +$("rfMin").value || 0;
    const search = $("rfSearch").value.trim().toLowerCase();
    const shown = requests.filter((r) => (!status || r.status === status) && Number(r.budget) >= min &&
      (!search || `${r.title} ${r.audience_wanted} ${r.details}`.toLowerCase().includes(search)));
    $("requests").replaceChildren(...(shown.length ? shown.map((r) => {
      const li = el("li");
      li.append(el("strong", `${r.title}: budget ${money(r.budget)} (${r.status})`));
      if (partner) li.append(el("p", `From ${r.advertiser_name}`, { className: "hint" }));
      if (r.audience_wanted) li.append(el("p", `Wants to reach: ${r.audience_wanted}`));
      if (r.details) li.append(el("p", r.details));
      if (partner && listings.length) {
        const choose = el("select");
        choose.append(...listings.map((l) => el("option", `${listingName(l.id)}, ${money(l.price)} per ${l.unit}`, { value: l.id })));
        li.append(choose, el("button", "Offer this", {
          onclick: () => {
            const l = listings.find((x) => x.id === +choose.value);
            open({ listing_id: l.id, advertiser_id: r.advertiser_id });
            $("chatText").value = `About "${r.title}": I offer ${l.format || l.channel} at ${money(l.price)} per ${l.unit}.`;
          },
        }));
      } else if (partner) {
        li.append(el("p", "Add a listing to make an offer.", { className: "hint" }));
      } else if (r.status === "open") {
        li.append(el("button", "Close request", {
          onclick: async () => {
            await ctx.run(ctx.db.from("ad_requests").update({ status: "closed" }).eq("id", r.id));
            await load();
          },
        }));
      }
      return li;
    }) : [el("li", requests.length ? "Nothing matches these filters." : partner ? "No open requests." : "You have no requests.")]));
  }

  ["rfSearch", "rfStatus", "rfMin"].forEach((id) => $(id).addEventListener("input", () => ctx && renderRequests(board)));
  $("lchannel").addEventListener("change", fillFormats);
  $("lformat").addEventListener("change", () => ($("lunit").value = formatsNow()[$("lformat").value]));
  $("lplatform").addEventListener("change", fillFormats);
  $("addSocial").onclick = async () => {
    const link = $("slink").value.trim();
    if (!/^https?:\/\//i.test(link)) return ctx.say("Paste the full link, starting with https://");
    await ctx.run(ctx.db.from("social_channels").insert({
      partner_id: ctx.user.id, platform: $("splatform").value, link,
      followers: Math.max(0, Math.floor(+$("sfollowers").value || 0)),
    }));
    $("slink").value = $("sfollowers").value = "";
    await loadSocials();
  };
  $("send").onclick = send;
  $("chatText").addEventListener("keydown", (e) => { if (e.key === "Enter") send(); });
  $("askOwner").onclick = () => {
    const id = ctx && ctx.picked();
    if (!id) return ctx.say("Pick a placement first.");
    open({ listing_id: id, advertiser_id: ctx.user.id });
  };
  $("addRequest").onclick = async () => {
    const title = $("rtitle").value.trim();
    const budget = +$("rbudget").value;
    if (!title || !(budget > 0)) return ctx.say("Add a title and a budget.");
    await ctx.run(ctx.db.from("ad_requests").insert({
      title, budget, audience_wanted: $("raudience").value.trim(), details: $("rdetails").value.trim(),
    }));
    ["rtitle", "rbudget", "raudience", "rdetails"].forEach((id) => ($(id).value = ""));
    await load();
    ctx.say("Request posted. Approved media owners can see it.");
  };
  fillFormats();

  window.Extras = {
    FORMATS, describe, listingFields, contactButton,
    reset() { ctx = null; thread = null; messages = []; listings = []; board = []; seen = ""; },
    async start(context, list) {
      ctx = context;
      listings = list;
      await fillProfile();
      await loadSocials();
      $("ownerCard").hidden = true;
      await load();
    },
    setListings(list) {
      listings = list;
      if (ctx) renderRequests(board);
    },
    async poll() {
      if (!ctx) return;
      const [m, r] = await Promise.all([
        ctx.db.from("messages").select("*").order("id"),
        ctx.db.from("ad_requests").select("*").order("id", { ascending: false }),
      ]);
      /* Do not redraw the request list while someone is choosing an offer. */
      if (!m.data || !r.data || $("requests").contains(document.activeElement)) return;
      if (JSON.stringify([m.data, r.data]) !== seen) render(m.data, r.data);
    },
  };
})();
