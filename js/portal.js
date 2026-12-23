(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const money = (n) => "$" + n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  const KEY = "nightsky.portal";

  /* Invented listings. */
  const LISTINGS = [
    { name: "Example billboard, city centre", channel: "Billboard", unit: "Days", price: 120 },
    { name: "Example Telegram channel", channel: "Telegram", unit: "Posts", price: 60 },
    { name: "Example blogger", channel: "Blogger", unit: "Videos", price: 150 },
  ];
  const BUTTONS = {
    in_review: "Send for review", cancelled: "Cancel", approved: "Approve", changes_requested: "Request changes",
    paid: "Pay (simulated)", live: "Mark as live", proof_sent: "Send proof", completed: "Confirm and close",
  };

  let orders = [];
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(saved)) orders = saved;
  } catch (e) { /* storage unavailable: keep orders in memory */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(orders)); } catch (e) { /* ignore */ } };

  function el(tag, text, props) {
    return Object.assign(document.createElement(tag), { textContent: text || "" }, props);
  }
  const issueText = (i) => `${i.level === "block" ? "Blocked" : "Check"}: ${i.msg} (Advertising Law, art. ${i.article})`;

  function draft() {
    const l = LISTINGS[$("listing").value];
    const qty = +$("qty").value;
    const valid = Number.isInteger(qty) && qty >= 1;
    return {
      listing: l.name, channel: l.channel, unit: l.unit, qty: valid ? qty : 0, cost: valid ? l.price * qty : 0,
      textUz: $("textUz").value, textRu: $("textRu").value, link: $("link").value.trim(),
      status: "draft", history: [],
    };
  }

  function preview() {
    const d = draft();
    $("unit").textContent = d.unit;
    $("price").textContent = d.cost ? `You pay ${money(NightSky.fees(d.cost).customerPays)} including the 5% fee.` : "Enter a whole number.";
    const issues = Flow.checkAd(d);
    $("issues").replaceChildren(...(issues.length ? issues.map(issueText) : ["No keyword issues found. A person still needs to review."]).map((t) => el("li", t)));
  }

  function card(o, i, role) {
    const li = el("li");
    li.append(el("strong", `${o.listing}, ${o.qty} ${o.unit.toLowerCase()}, ${money(o.cost)}: ${o.status.replace("_", " ")}`));
    li.append(el("p", o.textUz));
    if (o.textRu) li.append(el("p", o.textRu));
    if (/^https?:\/\//i.test(o.link)) li.append(el("a", "Open file", { href: o.link, target: "_blank", rel: "noopener" }));
    Flow.checkAd(o).forEach((x) => li.append(el("p", issueText(x), { className: "hint" })));
    o.history.filter((h) => h.note).forEach((h) => li.append(el("p", `${h.role}: ${h.note}`, { className: "hint" })));

    const next = Flow.actions(o.status, role);
    if (!next.length) return li;
    const editable = role === "advertiser" && o.status === "changes_requested";
    const uz = el("textarea", "", { value: o.textUz, rows: 3 });
    const ru = el("textarea", "", { value: o.textRu, rows: 3 });
    if (editable) li.append(el("p", "Edit the text (Uzbek, then Russian):"), uz, ru);

    const note = el("input", "", { placeholder: "Comment or proof link" });
    if (next.includes("changes_requested") || next.includes("proof_sent")) li.append(note);
    const views = el("input", "", { type: "number", min: 0, placeholder: "Views" });
    const leads = el("input", "", { type: "number", min: 0, placeholder: "Leads" });
    if (next.includes("proof_sent")) li.append(views, leads);

    const msg = el("p", "", { className: "hint" });
    next.forEach((status) => li.append(el("button", BUTTONS[status], {
      onclick: () => {
        const base = Object.assign({}, o, editable ? { textUz: uz.value, textRu: ru.value } : {});
        if (status === "proof_sent") {
          base.views = Math.max(0, +views.value || 0);
          base.leads = Math.max(0, +leads.value || 0);
        }
        const moved = Flow.move(base, role, status, note.value);
        if (moved === base) {
          msg.textContent = status === "in_review" ? "Fix the blocked items first." : "Write a comment or proof link first.";
          return;
        }
        orders[i] = moved;
        save();
        render();
      },
    })));
    li.append(msg);
    return li;
  }

  function render() {
    const role = $("role").value;
    $("create").hidden = role !== "advertiser";
    /* Partners do not see drafts. */
    const rows = orders.map((o, i) => (role === "partner" && o.status === "draft" ? null : card(o, i, role))).filter(Boolean);
    $("list").replaceChildren(...(rows.length ? rows : [el("li", "No orders yet.")]));

    const t = Flow.totals(orders);
    const max = Math.max(1, ...Object.values(t).map((v) => v.spend));
    const bars = Object.entries(t).map(([channel, v]) => {
      const box = el("div");
      box.append(el("p", `${channel}: ${money(v.spend)}, ${v.views} views, ${v.leads} leads` +
        (v.leads ? `, ${money(v.spend / v.leads)} per lead` : "")));
      const bar = el("div", "", { className: "bar" });
      bar.style.width = `${(v.spend / max) * 100}%`;
      box.append(bar);
      return box;
    });
    $("report").replaceChildren(...(bars.length ? bars : [el("p", "No paid orders yet.")]));
  }

  $("listing").append(...LISTINGS.map((l, i) => el("option", `${l.name} (${money(l.price)})`, { value: i })));
  $("create").addEventListener("input", preview);
  $("role").addEventListener("change", render);
  $("add").addEventListener("click", () => {
    const d = draft();
    if (!d.cost) return;
    orders.push(d);
    save();
    ["textUz", "textRu", "link"].forEach((id) => ($(id).value = ""));
    preview();
    render();
  });
  preview();
  render();
})();
