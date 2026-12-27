/* A single daily series drawn as SVG. Pointer or arrow keys show the value of a day. */
(function (root) {
  "use strict";
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text ?? "" }, props);
  const NS = "http://www.w3.org/2000/svg";
  const svg = (tag, attrs, text) => {
    const node = document.createElementNS(NS, tag);
    Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
    if (text !== undefined) node.textContent = text;
    return node;
  };

  function draw(box, { labels, values, format, tick, name }) {
    const chart = el("div", "", { className: "chart", tabIndex: 0 });
    box.replaceChildren(chart);
    const W = chart.clientWidth, H = chart.clientHeight, left = 48, bottom = 22, top = 10;
    const peak = Math.max(...values) || 1;
    const unit = 10 ** Math.floor(Math.log10(peak));
    const max = [1, 2, 2.5, 4, 5, 10].map((m) => m * unit).find((m) => m >= peak);
    const x = (i) => left + (values.length === 1 ? (W - left) / 2 : (i * (W - left - 8)) / (values.length - 1));
    const y = (v) => top + (1 - v / max) * (H - top - bottom);
    const root = svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `Daily ${name}, ${labels[0]} to ${labels[labels.length - 1]}. Highest ${format(Math.max(...values))}.` });
    [0, 0.5, 1].forEach((f) => root.append(svg("line", { class: "grid-line", x1: left, x2: W, y1: y(max * f), y2: y(max * f) }),
      svg("text", { x: left - 8, y: y(max * f) + 4, "text-anchor": "end" }, tick(max * f))));
    const every = Math.ceil(values.length / Math.max(2, Math.floor((W - left) / 64)));
    labels.forEach((label, i) => {
      if ((values.length - 1 - i) % every) return;
      root.append(svg("text", { x: x(i), y: H - 4, "text-anchor": i === values.length - 1 && i ? "end" : "middle" }, label));
    });
    const line = values.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join("");
    const hair = svg("line", { class: "hair", y1: top, y2: y(0), visibility: "hidden" });
    const mark = svg("circle", { class: "dot-mark", r: 4, cx: x(values.length - 1), cy: y(values[values.length - 1]) });
    root.append(svg("path", { class: "area", d: `${line}L${x(values.length - 1)},${y(0)}L${x(0)},${y(0)}Z` }), svg("path", { class: "line", d: line }), hair, mark);
    const tip = el("div", "", { className: "tip", hidden: true });
    tip.setAttribute("aria-live", "polite");
    chart.append(root, tip);
    let at = values.length - 1;
    const point = (i) => {
      at = Math.max(0, Math.min(values.length - 1, i));
      hair.setAttribute("x1", x(at)); hair.setAttribute("x2", x(at)); hair.setAttribute("visibility", "visible");
      mark.setAttribute("cx", x(at)); mark.setAttribute("cy", y(values[at]));
      tip.textContent = `${labels[at]}: ${format(values[at])}`;
      tip.hidden = false;
      tip.style.left = `${Math.max(tip.offsetWidth / 2, Math.min(W - tip.offsetWidth / 2, x(at)))}px`;
    };
    const hide = () => { tip.hidden = true; hair.setAttribute("visibility", "hidden"); };
    chart.onpointermove = chart.onpointerdown = (e) => point(Math.round(((e.clientX - chart.getBoundingClientRect().left - left) / (W - left - 8)) * (values.length - 1)));
    chart.onpointerleave = chart.onblur = hide;
    chart.onfocus = () => point(at);
    chart.onkeydown = (e) => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (step) { e.preventDefault(); point(at + step); }
    };
  }

  root.TrendChart = { draw };
})(this);
