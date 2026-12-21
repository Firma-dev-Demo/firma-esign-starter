// Local development only. A tunnel makes a port public, and this app has no login.
// So the tunnel points at this proxy (port 3001), which forwards ONLY
// `POST /api/firma-webhook` and `POST /api/firma-webhook/<customer id>` to the Next.js app
// on port 3000 and refuses everything else.
import http from "node:http";

const TARGET = { host: "127.0.0.1", port: 3000 };
const ALLOWED = /^\/api\/firma-webhook(\/[0-9a-f-]{36})?$/; // demo path, or one customer's path

http
  .createServer((req, res) => {
    if (req.method !== "POST" || !ALLOWED.test(req.url ?? "")) {
      res.writeHead(404).end();
      return;
    }
    const upstream = http.request(
      { ...TARGET, path: req.url, method: "POST", headers: { ...req.headers, host: `${TARGET.host}:${TARGET.port}` } },
      (up) => {
        res.writeHead(up.statusCode ?? 502, up.headers);
        up.pipe(res);
      },
    );
    upstream.on("error", () => res.writeHead(502).end());
    req.pipe(upstream);
  })
  .listen(3001, "127.0.0.1", () => console.log(`webhook proxy: 3001 -> ${TARGET.port}, webhook paths only`));
