/* Serves the repository under /nightsky/, the same path GitHub Pages uses. */
"use strict";
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const root = path.join(__dirname, "../..");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".png": "image/png", ".svg": "image/svg+xml" };

http.createServer((req, res) => {
  let name = decodeURIComponent(new URL(req.url, "http://localhost").pathname).replace(/^\/nightsky\//, "");
  if (name === "" || name === "/") name = "index.html";
  const file = path.join(root, path.normalize(name));
  const found = file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile();
  const send = found ? file : path.join(root, "404.html");
  res.writeHead(found ? 200 : 404, { "content-type": `${types[path.extname(send)] || "application/octet-stream"}; charset=utf-8` });
  fs.createReadStream(send).pipe(res);
}).listen(Number(process.env.PORT) || 4173);
