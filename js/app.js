(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const money = (n) => "$" + n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  const list = (el, items) => {
    el.replaceChildren(...items.map((t) => Object.assign(document.createElement("li"), { textContent: t })));
  };

  function planner() {
    const weights = {};
    document.querySelectorAll(".w").forEach((i) => (weights[i.dataset.name] = Math.max(0, +i.value)));
    const split = NightSky.allocate(+$("budget").value, weights);
    const spend = Object.values(split).reduce((a, b) => a + b, 0);
    const f = NightSky.fees(spend);
    list($("plan"), spend === 0 ? ["Enter a budget and at least one weight."] : [
      ...Object.entries(split).map(([k, v]) => `${k}: ${money(v)}`),
      `You pay: ${money(f.customerPays)}`,
      `Media owners receive: ${money(f.ownerReceives)}`,
      `NightSky revenue: ${money(f.nightskyRevenue)}`,
    ]);
  }

  function score() {
    const input = {};
    ["headline", "cta", "textColor", "bgColor", "channel"].forEach((k) => (input[k] = $(k).value));
    const r = NightSky.starScore(input);
    $("score").textContent = `StarScore: ${r.score} / 100`;
    list($("tips"), r.tips);
    const p = $("preview");
    p.textContent = `${input.headline}  |  ${input.cta}`;
    p.style.color = input.textColor;
    p.style.background = input.bgColor;
  }

  function attribution() {
    const [eu, ec, cu, cc] = ["eu", "ec", "cu", "cc"].map((id) => +$(id).value);
    const valid = ec >= 0 && cc >= 0 && ec <= eu && cc <= cu;
    const r = valid ? NightSky.lift(eu, ec, cu, cc) : null;
    $("lift").textContent = !r
      ? "Check the numbers: conversions cannot exceed group size."
      : `Exposed ${(r.exposedRate * 100).toFixed(2)}% vs control ${(r.controlRate * 100).toFixed(2)}%. ` +
        (r.liftPct === null ? "" : `Lift: ${r.liftPct.toFixed(1)}%. `) +
        (r.significant ? "Unlikely to be chance (95% level)." : "Could easily be chance.");
  }

  const all = () => { planner(); score(); attribution(); };
  document.addEventListener("input", all);
  all();
})();
