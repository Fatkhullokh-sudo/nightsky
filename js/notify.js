/* The bell: news from the other side of your orders, chats and requests. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text || "" }, props);
  const WEEK = 7 * 864e5;
  let me = null, role = "", seenAt = 0;
  const data = { orders: [], messages: [], requests: [] };

  const store = (value) => {
    try {
      if (value === undefined) return Number(localStorage.getItem(`ns-seen-${me}`));
      localStorage.setItem(`ns-seen-${me}`, String(value));
    } catch (e) { /* storage blocked: remember for this visit only */ }
    return 0;
  };

  function items() {
    const orders = data.orders.flatMap((o) => (o.order_events || [])
      .filter((e) => e.actor !== me)
      .map((e) => ({ at: e.at, tab: "orders", text: `Order ${o.id}: ${e.status.replace("_", " ")}` })));
    const messages = data.messages.filter((m) => m.sender !== me)
      .map((m) => ({ at: m.at, tab: "chat", text: `New message from ${m.sender_name}` }));
    const requests = role === "partner" ? data.requests.filter((r) => r.status === "open")
      .map((r) => ({ at: r.created_at, tab: "requests", text: `New request: ${r.title}` })) : [];
    return orders.concat(messages, requests).sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 15);
  }

  function draw() {
    if (!me) return;
    const list = items();
    const fresh = list.filter((i) => new Date(i.at).getTime() > seenAt).length;
    if (fresh) $("bell").dataset.count = fresh;
    else delete $("bell").dataset.count;
    $("notes").replaceChildren(...(list.length ? list.map((i) => {
      const li = el("li");
      const b = el("button", i.text, { type: "button" });
      b.dataset.tab = i.tab;
      b.classList.toggle("fresh", new Date(i.at).getTime() > seenAt);
      b.append(el("small", new Date(i.at).toLocaleString()));
      b.onclick = () => toggle(false);
      li.append(b);
      return li;
    }) : [el("li", "Nothing new yet.")]));
  }

  function toggle(open) {
    $("noteBox").hidden = !open;
    $("bell").setAttribute("aria-expanded", String(open));
    if (open) return draw();
    seenAt = Date.now();
    store(seenAt);
    draw();
  }

  $("bell").onclick = () => toggle($("noteBox").hidden);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || $("noteBox").hidden) return;
    toggle(false);
    $("bell").focus();
  });

  window.Notify = {
    start(userId, userRole) {
      me = userId;
      role = userRole;
      seenAt = store() || Date.now() - WEEK;
      $("bell").hidden = false;
    },
    stop() {
      me = null;
      data.orders = data.messages = data.requests = [];
      $("bell").hidden = true;
      $("noteBox").hidden = true;
    },
    set(kind, list) { data[kind] = list; draw(); },
  };
})();
