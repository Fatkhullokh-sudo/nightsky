/* NightSky core logic. Works in the browser and in Node (for tests). */
(function (root) {
  "use strict";

  const FEES = { customer: 0.05, mediaOwner: 0.05 };

  /* Split a media budget across channels in proportion to their weights (whole dollars). */
  function allocate(budget, weights) {
    const entries = Object.entries(weights).filter(([, w]) => w > 0);
    const total = entries.reduce((s, [, w]) => s + w, 0);
    if (!(budget > 0) || total === 0) return {};
    const whole = Math.floor(budget);
    const raw = entries.map(([k, w]) => [k, (whole * w) / total]);
    const out = Object.fromEntries(raw.map(([k, v]) => [k, Math.floor(v)]));
    let left = whole - Object.values(out).reduce((a, b) => a + b, 0);
    raw.sort((a, b) => (b[1] % 1) - (a[1] % 1));
    for (let i = 0; left > 0; i++, left--) out[raw[i][0]] += 1;
    return out;
  }

  /* 5% service fee from the customer plus 5% referral fee from the media owner. */
  function fees(mediaSpend) {
    const customerFee = mediaSpend * FEES.customer;
    const ownerFee = mediaSpend * FEES.mediaOwner;
    return {
      customerPays: mediaSpend + customerFee,
      ownerReceives: mediaSpend - ownerFee,
      nightskyRevenue: customerFee + ownerFee,
    };
  }

  function luminance(hex) {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }

  function contrast(a, b) {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  }

  /* StarScore v0: a transparent rule-based checklist, NOT a trained AI model. */
  function starScore({ headline, cta, textColor, bgColor, channel }) {
    const words = headline.trim().split(/\s+/).filter(Boolean).length;
    const maxWords = channel === "dooh" ? 7 : 12;
    const ratio = contrast(textColor, bgColor);
    const tips = [];
    let score = 0;

    if (words > 0 && words <= maxWords) score += 35;
    else tips.push(words === 0 ? "Add a headline." : `Shorten the headline to ${maxWords} words or fewer.`);

    if (ratio >= 4.5) score += 35;
    else tips.push(`Raise text contrast (now ${ratio.toFixed(1)}:1, aim for 4.5:1).`);

    const ctaWords = cta.trim().split(/\s+/).filter(Boolean).length;
    if (ctaWords >= 1 && ctaWords <= 4) score += 30;
    else tips.push("Use a call to action of 1 to 4 words.");

    return { score, tips };
  }

  /* Compare people who passed a screen with a control group (two-proportion z-test). */
  function lift(exposedUsers, exposedConv, controlUsers, controlConv) {
    if (!(exposedUsers > 0 && controlUsers > 0)) return null;
    const pe = exposedConv / exposedUsers;
    const pc = controlConv / controlUsers;
    const p = (exposedConv + controlConv) / (exposedUsers + controlUsers);
    const se = Math.sqrt(p * (1 - p) * (1 / exposedUsers + 1 / controlUsers));
    const z = se > 0 ? (pe - pc) / se : 0;
    return {
      exposedRate: pe,
      controlRate: pc,
      liftPct: pc > 0 ? ((pe - pc) / pc) * 100 : null,
      significant: Math.abs(z) >= 1.96,
    };
  }

  /* Cost of booking one screen for a number of days, within its availability. */
  function quote(screen, days) {
    if (!Number.isInteger(days) || days < 1 || days > screen.daysAvailable) return null;
    return Object.assign({ mediaSpend: screen.pricePerDay * days }, fees(screen.pricePerDay * days));
  }

  /* An order moves forward one step at a time, or is cancelled before it goes live. */
  const NEXT = {
    requested: ["accepted", "cancelled"],
    accepted: ["live", "cancelled"],
    live: ["completed"],
    completed: [],
    cancelled: [],
  };
  const nextStatuses = (status) => NEXT[status] || [];
  function advance(order, status) {
    return nextStatuses(order.status).includes(status) ? Object.assign({}, order, { status }) : order;
  }

  const api = { allocate, fees, contrast, starScore, lift, quote, nextStatuses, advance };
  if (typeof module !== "undefined") module.exports = api;
  else root.NightSky = api;
})(this);
