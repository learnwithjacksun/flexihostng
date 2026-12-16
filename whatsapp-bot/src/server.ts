import { timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage } from "node:http";
import QRCode from "qrcode";
import { wa } from "./client.js";
import { config } from "./config.js";

/** HTTP Basic login: user "admin", password ADMIN_KEY. Browsers ask for it themselves. */
function isAdmin(req: IncomingMessage) {
  const header = req.headers.authorization ?? "";
  if (!header.startsWith("Basic ")) return false;
  const given = Buffer.from(Buffer.from(header.slice(6), "base64").toString());
  const expected = Buffer.from(`admin:${config.adminKey}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

const page = (body: string, refresh = false) =>
  `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">` +
  `${refresh ? '<meta http-equiv="refresh" content="5">' : ""}<title>Flexihost WhatsApp bot</title>` +
  `<style>body{font-family:system-ui,sans-serif;max-width:420px;margin:40px auto;padding:0 16px;text-align:center}svg{width:100%;height:auto}</style>` +
  `</head><body>${body}</body></html>`;

export function startServer() {
  const server = createServer(async (req, res) => {
    const url = (req.url ?? "/").split("?")[0];
    const end = (status: number, body = "", type = "text/plain") =>
      res.writeHead(status, { "content-type": `${type}; charset=utf-8`, "cache-control": "no-store" }).end(body);

    // Always "ok" while the process runs, so Render doesn't restart it while it waits for a QR scan.
    if ((req.method === "GET" || req.method === "HEAD") && (url === "/health" || url === "/")) return end(200, "ok");
    if (req.method !== "GET" || (url !== "/qr" && url !== "/status")) return end(404);
    if (!isAdmin(req)) {
      res.writeHead(401, { "www-authenticate": 'Basic realm="Flexihost WhatsApp bot"' }).end();
      return;
    }

    if (url === "/status") {
      const mb = (n: number) => Math.round(n / 1024 / 1024);
      const { rss, heapUsed } = process.memoryUsage();
      return end(200, JSON.stringify({ status: wa.status, nodeMemoryMb: { rss: mb(rss), heapUsed: mb(heapUsed) } }), "application/json");
    }

    if (wa.status === "ready") return end(200, page("<h2>✅ Already linked</h2><p>The bot is connected to WhatsApp.</p>"), "text/html");
    if (!wa.qr) return end(200, page("<h2>Starting…</h2><p>This page refreshes by itself.</p>", true), "text/html");
    const svg = await QRCode.toString(wa.qr, { type: "svg", margin: 2 });
    return end(
      200,
      page(`<h2>Link the bot</h2><p>On the bot phone: WhatsApp → Linked devices → Link a device, then scan.</p>${svg}<p><small>Refreshes every 5 seconds, so this is always the current code.</small></p>`, true),
      "text/html",
    );
  });
  server.listen(config.port, () => console.log(`Listening on :${config.port}`));
  return server;
}
