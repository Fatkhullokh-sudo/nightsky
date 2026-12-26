/* Sample advertising placements. Every name, owner, price, audience and position here is invented. */
(function (root) {
  "use strict";
  const CITIES = { Tashkent: [41.311, 69.28], Samarkand: [39.654, 66.96], Bukhara: [39.774, 64.423], Namangan: [40.998, 71.672],
    Andijan: [40.782, 72.344], Fergana: [40.386, 71.787], Nukus: [42.46, 59.61], Qarshi: [38.861, 65.789] };
  const OWNERS = ["Orzu Outdoor", "Silk Road Screens", "Chorsu Media", "Yulduz Transit", "Registon Ads", "Zarafshan Broadcast", "Afrosiyob Radio", "Navro'z Digital", "Sharq Creators", "Oqtepa Agency"];
  /* id, name, city, channel, format, unit, price in USD, audience, owner number, offset north, offset east, extra */
  const ROWS = [
    ["x1", "Amir Temur square screen", "Tashkent", "Billboard", "Video on screen", "day", 90, 40000, 1, 0, 0],
    ["x2", "Chilanzar roadside banner", "Tashkent", "Billboard", "Static banner", "day", 45, 22000, 0, -0.035, -0.075],
    ["x3", "City bus, full wrap", "Tashkent", "Bus", "Full wrap", "month", 600, 150000, 3, 0.022, -0.02],
    ["x4", "Bus inside posters", "Tashkent", "Bus", "Inside poster", "month", 120, 30000, 3, -0.018, 0.015],
    ["x5", "Evening TV spot", "Tashkent", "TV", "30-second spot", "airing", 200, 90000, 5, 0.03, 0.03, { time_slot: "19:00 to 22:00" }],
    ["x6", "Morning radio minute", "Tashkent", "Radio", "Per minute", "minute", 40, 25000, 6, 0.012, -0.045, { time_slot: "08:00 to 10:00" }],
    ["x7", "Food channel post", "Tashkent", "Telegram", "Post", "post", 70, 18000, 8, -0.008, 0.052, { platform: "Telegram" }],
    ["x8", "Lifestyle story", "Tashkent", "Blogger", "Story", "story", 60, 12000, 8, 0.041, -0.006, { platform: "Instagram" }],
    ["x9", "Tech video mention", "Tashkent", "Blogger", "Integrated mention", "video", 250, 35000, 9, -0.042, 0.004, { platform: "YouTube" }],
    ["x10", "Chorsu market screen", "Tashkent", "Billboard", "Video on screen", "day", 75, 38000, 2, 0.015, -0.046],
    ["x11", "Yunusobod crossroad banner", "Tashkent", "Billboard", "Static banner", "day", 40, 19000, 0, 0.054, 0.008],
    ["x12", "Sergeli road billboard", "Tashkent", "Billboard", "Static banner", "day", 30, 14000, 2, -0.082, -0.05],
    ["x13", "Airport road screen", "Tashkent", "Billboard", "Video on screen", "day", 85, 33000, 1, -0.05, 0.001],
    ["x14", "Metro bus route posters", "Tashkent", "Bus", "Side poster", "month", 260, 70000, 3, 0.004, 0.028],
    ["x15", "Registan road screen", "Samarkand", "Billboard", "Video on screen", "day", 55, 21000, 4, 0.001, 0.015],
    ["x16", "Siyob bazaar banner", "Samarkand", "Billboard", "Static banner", "day", 25, 13000, 4, 0.008, 0.02],
    ["x17", "Samarkand city bus", "Samarkand", "Bus", "Full wrap", "month", 380, 80000, 3, -0.012, -0.022],
    ["x18", "Zarafshan TV evening", "Samarkand", "TV", "30-second spot", "airing", 90, 35000, 5, 0.02, -0.01, { time_slot: "19:00 to 22:00" }],
    ["x19", "Old city entrance banner", "Bukhara", "Billboard", "Static banner", "day", 22, 9000, 0, 0.003, 0.006],
    ["x20", "Bukhara drive time radio", "Bukhara", "Radio", "Per minute", "minute", 18, 8000, 6, -0.01, 0.012, { time_slot: "17:00 to 19:00" }],
    ["x21", "Bukhara travel blogger", "Bukhara", "Blogger", "Reel", "video", 80, 15000, 8, 0.012, -0.014, { platform: "Instagram" }],
    ["x22", "Namangan center screen", "Namangan", "Billboard", "Video on screen", "day", 35, 16000, 7, 0, 0],
    ["x23", "Namangan local channel", "Namangan", "Telegram", "Post", "post", 30, 11000, 9, 0.014, 0.018, { platform: "Telegram" }],
    ["x24", "Andijan market banner", "Andijan", "Billboard", "Static banner", "day", 24, 12000, 2, 0, 0],
    ["x25", "Andijan bus posters", "Andijan", "Bus", "Inside poster", "month", 70, 20000, 3, 0.013, -0.012],
    ["x26", "Fergana park screen", "Fergana", "Billboard", "Video on screen", "day", 32, 13000, 7, 0, 0],
    ["x27", "Fergana valley radio", "Fergana", "Radio", "Per minute", "minute", 20, 14000, 6, -0.012, 0.015, { time_slot: "08:00 to 10:00" }],
    ["x28", "Nukus avenue banner", "Nukus", "Billboard", "Static banner", "day", 18, 7000, 0, 0, 0],
    ["x29", "Qarshi station banner", "Qarshi", "Billboard", "Static banner", "day", 20, 8000, 2, 0, 0],
    ["x30", "Qarshi youth channel", "Qarshi", "Telegram", "Post", "post", 22, 6000, 9, 0.012, 0.014, { platform: "Telegram" }],
  ];
  const items = ROWS.map(([id, name, city, channel, format, unit, price, audience, owner, north, east, extra]) =>
    Object.assign({ id, name, city, channel, format, unit, price, audience, owner: OWNERS[owner], lat: CITIES[city][0] + north, lng: CITIES[city][1] + east,
      platform: "", time_slot: "", example: true }, extra));

  /* Sample availability: a repeatable pattern, so the same day always shows the same answer. */
  function booked(id, year, month, day) {
    let h = 0;
    for (const ch of `${id}-${year}-${month}-${Math.ceil(day / 3)}`) h = (h * 31 + ch.charCodeAt(0)) % 1009;
    return h % 4 === 0;
  }

  function filter(list, { city = "", channel = "", max = 0 } = {}) {
    return list.filter((p) => (!city || p.city === city) && (!channel || p.channel === channel) && (!(max > 0) || p.price <= max));
  }

  const api = { CITIES, OWNERS, items, booked, filter };
  if (typeof module !== "undefined") module.exports = api;
  else root.Inventory = api;
})(this);
