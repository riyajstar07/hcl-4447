// Zero-dependency dev server for the HRMS frontend.
//  - Serves the static files in ./public
//  - Proxies /v1/** and /api/** to the API Gateway (default http://localhost:8080)
//    so the browser only ever talks to ONE origin -> no CORS changes needed in Spring.
//  - MOCK=1 answers the API itself from memory, so you can demo the UI without MySQL/Eureka.
//
// Run:   node server.js            (real backend through the gateway)
//        MOCK=1 node server.js     (demo mode, no backend needed)

const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.env.PORT) || 5173;
const GATEWAY = new URL(process.env.GATEWAY || "http://localhost:8080");
const MOCK = process.env.MOCK === "1";
const PUBLIC = path.join(__dirname, "public");

const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml" };

function serveStatic(req, res) {
  const urlPath = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const file = path.join(PUBLIC, urlPath === "/" ? "index.html" : urlPath);
  if (!file.startsWith(PUBLIC)) return res.writeHead(403).end();
  fs.readFile(file, (err, data) => {
    if (err) return res.writeHead(404).end("Not found");
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
    res.end(data);
  });
}

function proxy(req, res) {
  const headers = { ...req.headers, host: GATEWAY.host };
  delete headers.origin; // same-origin from Spring's point of view
  delete headers.referer;
  const upstream = http.request(
    { hostname: GATEWAY.hostname, port: GATEWAY.port, path: req.url, method: req.method, headers },
    (up) => { res.writeHead(up.statusCode, up.headers); up.pipe(res); }
  );
  upstream.on("error", () => {
    res.writeHead(502, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: `Gateway not reachable at ${GATEWAY.origin}. Is it running?` }));
  });
  req.pipe(upstream);
}

http
  .createServer((req, res) => {
    const isApi = req.url.startsWith("/v1/") || req.url.startsWith("/api/");
    if (!isApi) return serveStatic(req, res);
    return MOCK ? require("./mock")(req, res) : proxy(req, res);
  })
  .listen(PORT, () => {
    console.log(`HRMS frontend  ->  http://localhost:${PORT}`);
    console.log(MOCK ? "Mode: MOCK (in-memory demo data)" : `Proxying API calls to ${GATEWAY.origin}`);
  });
