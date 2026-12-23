/* Moving night sky behind the page. */
(function () {
  "use strict";
  const c = document.body.appendChild(Object.assign(document.createElement("canvas"), { id: "sky" }));
  c.setAttribute("aria-hidden", "true");
  const g = c.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const stars = Array.from({ length: 110 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.6 + 0.3, p: Math.random() * 6 }));
  function draw(t) {
    if (c.width !== innerWidth || c.height !== innerHeight) { c.width = innerWidth; c.height = innerHeight; }
    g.clearRect(0, 0, c.width, c.height);
    stars.forEach((s) => {
      g.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(t / 900 + s.p));
      g.fillStyle = "#fff";
      g.beginPath();
      g.arc(s.x * c.width, ((s.y * c.height) + t * s.r * 0.006) % c.height, s.r, 0, 7);
      g.fill();
    });
    if (!still) requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
})();
