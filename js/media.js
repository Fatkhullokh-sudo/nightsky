/* All pictures and videos of the placements page. To use your own, list file paths under
   photos or video for a channel, for example photos: { Bus: ["media/bus-1.jpg"] }.
   The order is night, close up, sunset. hero takes { video: "media/hero.mp4", poster: "media/hero.jpg" }.
   Without them the page draws the illustrations below. */
(function () {
  "use strict";
  const config = { photos: {}, video: {}, hero: {} };

  const SKY = [["#0b1324", "#14213d"], ["#14213d", "#31508f"], ["#f4a261", "#ffd6a5"]];
  const rect = (x, y, w, h, fill, r = 0, extra = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
  const circle = (x, y, r, fill, extra = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
  const text = (x, y, s, size, fill = "#0e0a3a") => `<text x="${x}" y="${y}" font-family="sans-serif" font-weight="800" font-size="${size}" text-anchor="middle" fill="${fill}">${s}</text>`;
  const skyline = () => [[0, 90, 45], [50, 60, 35], [90, 110, 50], [260, 80, 40], [305, 125, 55], [365, 70, 35]]
    .map(([x, h, w]) => rect(x, 240 - h, w, h, "#0f1b33") + rect(x + 8, 252 - h, 6, 8, "#ffc857") + rect(x + 22, 270 - h, 6, 8, "#ffc857")).join("");

  const SCENES = {
    Billboard: () => rect(96, 190, 10, 60, "#777") + rect(294, 190, 10, 60, "#777") + rect(60, 60, 280, 135, "#fff", 4) +
      rect(70, 70, 260, 115, "#5b84f0", 2) + text(200, 138, "YOUR AD", 38),
    Bus: () => `<g class="move">${rect(55, 130, 290, 100, "#ffc857", 16)}${[75, 130, 185, 240].map((x) => rect(x, 143, 45, 30, "#bfe3ff", 4)).join("")}${rect(297, 143, 35, 70, "#bfe3ff", 4)}${rect(75, 185, 200, 32, "#5b84f0", 4)}${text(175, 208, "YOUR AD", 20)}${circle(110, 232, 20, "#222")}${circle(285, 232, 20, "#222")}</g>`,
    TV: () => rect(75, 55, 250, 160, "#111", 8) + rect(85, 65, 230, 140, "#1f3566", 3) + `<path class="pulse" d="M180 100l55 33-55 33z" fill="#ffc857"/>` +
      text(200, 195, "YOUR SPOT", 18, "#fff") + rect(170, 215, 60, 25, "#333") + rect(130, 240, 140, 8, "#333"),
    Radio: () => rect(100, 120, 200, 110, "#5b84f0", 14) + circle(155, 175, 36, "#0e0a3a") + circle(155, 175, 14, "#ffc857") + rect(215, 148, 62, 18, "#fff", 4) +
      circle(230, 195, 9, "#0e0a3a") + circle(262, 195, 9, "#0e0a3a") + `<path d="M130 120L250 60" stroke="#ccc" stroke-width="5"/>` +
      [0, 1, 2].map((i) => `<path class="pulse p${i}" d="M${268 + i * 18} ${45 - i * 6}q18 18 0 40" stroke="#ffc857" stroke-width="5" fill="none"/>`).join(""),
    Telegram: () => rect(135, 35, 130, 215, "#fff", 18) + rect(148, 62, 90, 30, "#d8ecff", 10) + rect(148, 100, 104, 70, "#5b84f0", 10) +
      text(200, 142, "YOUR POST", 14) + rect(160, 178, 92, 24, "#d8ecff", 10) + `<path class="pulse" d="M292 80l55-22-18 62-14-18z" fill="#5ab3f0"/>`,
    Blogger: () => rect(135, 35, 130, 215, "#fff", 18) + rect(143, 50, 114, 190, "#1f3566", 10) + circle(200, 108, 28, "#ffc857") +
      rect(168, 140, 64, 55, "#ffc857", 24) + rect(152, 204, 96, 24, "#5b84f0", 12) + text(200, 221, "YOUR AD", 12) +
      `<path class="pulse" d="M300 95c-14-22-45 2 0 30 45-28 14-52 0-30z" fill="#5b84f0"/>`,
  };

  let drawn = 0;

  /* view 0: the street at night, 1: close up, 2: at sunset */
  function art(channel, view = 0) {
    const photo = (config.photos[channel] || [])[view];
    if (photo) return `<img src="${photo}" alt="" loading="lazy">`; /* path written by us above */
    const [top, bottom] = SKY[view];
    const id = `sky${++drawn}`; /* unique: a hidden drawing must not own another's colours */
    const scene = (SCENES[channel] || SCENES.Billboard)();
    return `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs>` +
      rect(0, 0, 400, 300, `url(#${id})`) +
      (view === 1 ? `<g transform="translate(-100 -80) scale(1.5)">${scene}</g>` : skyline() + rect(0, 248, 400, 52, "#2b2b3d") + rect(0, 272, 400, 4, "#ffc857", 0, 'opacity=".5"') + scene) + "</svg>";
  }

  window.Media = { config, art };
})();
