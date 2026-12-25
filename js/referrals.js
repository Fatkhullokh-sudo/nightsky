/* Referral links: media owners make them, owners and advertisers see the clicks. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text || "" }, props);
  let db = null, say = () => {}, me = null;

  const address = (code) => new URL(`go.html?c=${code}`, location.href).href;

  async function load() {
    const [links, stats] = await Promise.all([
      db.from("ref_links").select("*").order("id", { ascending: false }),
      db.rpc("ref_stats"),
    ]);
    if (links.error || stats.error) return say((links.error || stats.error).message);
    const counts = new Map((stats.data || []).map((s) => [s.link_id, s]));
    $("refList").replaceChildren(...(links.data.length ? links.data.map((l) => {
      const c = counts.get(l.id) || { clicks: 0, people: 0 };
      const li = el("li");
      const name = el("strong", l.label);
      name.setAttribute("data-no-i18n", "");
      const url = el("p", address(l.code), { className: "reflink" });
      url.setAttribute("data-no-i18n", "");
      const numbers = el("div", "", { className: "tiles" });
      [["Clicks", c.clicks], ["People", c.people]].forEach(([label, value]) => {
        const t = el("div", "", { className: "tile" });
        t.append(el("b", String(value)), el("span", label));
        numbers.append(t);
      });
      const goes = el("p", "", { className: "hint" });
      goes.setAttribute("data-no-i18n", "");
      goes.textContent = `→ ${l.target}${l.order_id ? ` (order ${l.order_id})` : ""}`;
      li.append(name, url, goes, numbers, el("button", "Copy link", {
        type: "button",
        onclick: async () => {
          try { await navigator.clipboard.writeText(url.textContent); say("Link copied."); }
          catch (e) { say("Select the link and copy it."); }
        },
      }));
      if (l.owner_id === me) li.append(el("button", "Delete link", {
        type: "button",
        onclick: async () => {
          if (!window.confirm(window.Settings.t("Delete this link and its click count?"))) return;
          const { error } = await db.from("ref_links").delete().eq("id", l.id);
          if (error) return say(error.message);
          await load();
        },
      }));
      return li;
    }) : [el("li", "No referral links yet.")]));
  }

  $("refAdd").onclick = async () => {
    const label = $("refLabel").value.trim();
    const target = $("refTarget").value.trim();
    if (!label || !/^https?:\/\/[^\s/?#@]+([/?#]\S*)?$/i.test(target)) return say("Enter a name and a full address starting with https://");
    const { error } = await db.from("ref_links").insert({ label, target, order_id: +$("refOrder").value || null });
    if (error) return say(error.message);
    $("refLabel").value = $("refTarget").value = "";
    say("Referral link created.");
    await load();
  };
  $("refRefresh").onclick = load;

  window.Referrals = {
    async start(client, tell, userId, role) {
      db = client; say = tell; me = userId;
      $("refForm").hidden = role !== "partner";
      await load();
    },
    orders(list) {
      const chosen = $("refOrder").value;
      $("refOrder").replaceChildren(el("option", "Not tied to an order", { value: "" }),
        ...list.map((o) => el("option", `${o.id}: ${o.listings.name}`, { value: o.id })));
      $("refOrder").value = chosen;
    },
  };
})();
