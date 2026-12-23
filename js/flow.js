/* Two-sided order workflow, ad checker and report totals. Browser and Node. */
(function (root) {
  "use strict";

  /* status -> role -> allowed next statuses */
  const FLOW = {
    draft: { advertiser: ["in_review", "cancelled"] },
    in_review: { partner: ["approved", "changes_requested"], advertiser: ["cancelled"] },
    changes_requested: { advertiser: ["in_review", "cancelled"] },
    approved: { advertiser: ["paid", "cancelled"] },
    paid: { partner: ["live"] },
    live: { partner: ["proof_sent"] },
    proof_sent: { advertiser: ["completed"] },
  };
  const actions = (status, role) => (FLOW[status] && FLOW[status][role]) || [];

  /* Returns a new order, or the same one if the move is not allowed. */
  function move(order, role, status, note) {
    const text = (note || "").trim();
    if (!actions(order.status, role).includes(status)) return order;
    if ((status === "changes_requested" || status === "proof_sent") && !text) return order;
    if (status === "in_review" && checkAd(order).some((i) => i.level === "block")) return order;
    const history = (order.history || []).concat({ role, status, note: text });
    return Object.assign({}, order, { status, history });
  }

  /* Keyword rules only. This is a first filter, not legal advice. */
  const RULES = [
    { level: "block", article: 46, msg: "Gambling advertising is banned.", words: ["kazino", "qimor", "казино", "букмекер"] },
    { level: "block", article: 40, msg: "Tobacco and nicotine advertising is restricted.", words: ["sigaret", "tamaki", "veyp", "сигарет", "табак", "вейп"] },
    { level: "warn", article: "38-39", msg: "Alcohol is restricted. Ask a lawyer.", words: ["aroq", "vino", "pivo", "водк", "вино", "пиво"] },
    { level: "warn", article: 5, msg: "Exaggeration can make an ad unreliable. Keep proof or remove the claim.", words: ["eng", "yagona", "лучш", "самый", "самая", "самое", "единствен"], exact: ["№1"] },
    { level: "warn", article: "34, 42", msg: "Guarantees are restricted for some goods and services.", words: ["kafolat", "гарант"] },
  ];

  const tokens = (s) => (s || "").toLowerCase().match(/№\s?\d+|[\p{L}\p{N}ʻʼ‘’']+/gu) || [];

  function checkAd({ textUz, textRu, channel }) {
    const issues = [];
    const uz = (textUz || "").trim();
    const ru = (textRu || "").trim();
    const words = tokens(`${uz} ${ru}`);
    if (!uz) issues.push({ level: "block", article: 6, msg: "An Uzbek text is required." });
    if (uz && ru.length > uz.length) issues.push({ level: "warn", article: 6, msg: "The translation should be smaller than the Uzbek text." });
    RULES.forEach((r) => {
      const hit = words.some((w) =>
        /* "eng" must match the whole word; other entries are word beginnings. */
        r.words.some((k) => (k === "eng" ? w === k : w.startsWith(k))) ||
        (r.exact || []).includes(w.replace(/\s/g, "")));
      if (hit) issues.push({ level: r.level, article: r.article, msg: r.msg });
    });
    if ((channel === "Telegram" || channel === "Blogger") && !words.some((w) => w.startsWith("reklama") || w.startsWith("реклам")))
      issues.push({ level: "warn", article: 18, msg: "Ads must be recognisable as ads. Add a label such as \"Reklama\"." });
    return issues;
  }

  function totals(orders) {
    const by = {};
    orders.filter((o) => ["paid", "live", "proof_sent", "completed"].includes(o.status)).forEach((o) => {
      const t = by[o.channel] || (by[o.channel] = { spend: 0, views: 0, leads: 0 });
      t.spend += o.cost;
      t.views += o.views || 0;
      t.leads += o.leads || 0;
    });
    return by;
  }

  const api = { actions, move, checkAd, totals };
  if (typeof module !== "undefined") module.exports = api;
  else root.Flow = api;
})(this);
