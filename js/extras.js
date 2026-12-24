/* Ad formats, chat and the request board. Used by live.js. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text || "" }, props);
  const money = (n) => "$" + Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });

  /* channel -> format -> what one unit is */
  const FORMATS = {
    Blogger: { "Story": "story", "Stories series": "series", "Photo post": "post", "Carousel": "post", "Video": "video" },
    Telegram: { "Post": "post", "Photo post": "post", "Video post": "post", "Pinned post": "day" },
    TV: { "30-second spot": "airing", "Per minute": "minute", "Sponsored segment": "segment" },
    Radio: { "30-second spot": "airing", "Per minute": "minute" },
    Billboard: { "Static banner": "day", "Video on screen": "day" },
  };

  const describe = (l) => [l.name, l.channel, l.format, l.time_slot,
    l.audience ? `about ${Number(l.audience).toLocaleString("en-US")} viewers (owner's figure)` : "",
    `per ${l.unit}`].filter(Boolean).join(", ");

  let ctx = null;
  let listings = [];
  let thread = null; /* { listing_id, advertiser_id } */
  let messages = [];
  let seen = "";
  let board = []; /* last loaded requests */

  function fillFormats() {
    const formats = FORMATS[$("lchannel").value];
    $("lformat").replaceChildren(...Object.keys(formats).map((f) => el("option", f)));
    $("lunit").value = formats[$("lformat").value];
    $("slotBox").hidden = !["TV", "Radio"].includes($("lchannel").value);
  }

  function listingFields() {
    const timed = !$("slotBox").hidden;
    const from = $("lfrom").value;
    const to = $("lto").value;
    return {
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
    $("chatBox").scrollIntoView({ behavior: "smooth" });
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

  function fillProfile() {
    ["name", "city", "bio", "link"].forEach((k) => ($(`p${k}`).value = ctx.profile[k] || ""));
  }

  $("updateProfile").onclick = async () => {
    const patch = {};
    ["name", "city", "bio", "link"].forEach((k) => (patch[k] = $(`p${k}`).value.trim()));
    if (!patch.name) return ctx.say("Enter your name.");
    await ctx.run(ctx.db.from("profiles").update(patch).eq("id", ctx.user.id).select().single());
    Object.assign(ctx.profile, patch);
    ctx.say("Profile saved.");
  };

  $("viewOwner").onclick = async () => {
    const l = listings.find((x) => x.id === (ctx && ctx.picked()));
    if (!l) return ctx.say("Pick a placement first.");
    const p = await ctx.run(ctx.db.from("profiles").select("*").eq("id", l.partner_id).maybeSingle());
    const card = $("ownerCard");
    card.hidden = !p;
    if (!p) return;
    card.replaceChildren(el("strong", p.name), el("p", p.city), el("p", p.bio || "No description yet."));
    if (/^https?:\/\//i.test(p.link)) card.append(el("a", "Visit page", { href: p.link, target: "_blank", rel: "noopener" }));
  };

  function renderRequests(requests) {
    const partner = ctx.profile.role === "partner";
    $("requests").replaceChildren(...(requests.length ? requests.map((r) => {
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
    }) : [el("li", partner ? "No open requests." : "You have no requests.")]));
  }

  $("lchannel").addEventListener("change", fillFormats);
  $("lformat").addEventListener("change", () => ($("lunit").value = FORMATS[$("lchannel").value][$("lformat").value]));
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
    FORMATS, describe, listingFields,
    reset() { ctx = null; thread = null; messages = []; listings = []; board = []; seen = ""; },
    async start(context, list) {
      ctx = context;
      listings = list;
      fillProfile();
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
