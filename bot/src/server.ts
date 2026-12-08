import { timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage } from "node:http";
import type { Update } from "grammy/types";
import { config } from "./config.js";

function validSecret(header: unknown) {
  const a = Buffer.from(String(header ?? ""));
  const b = Buffer.from(config.webhookSecret);
  return b.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}

async function readBody(req: IncomingMessage) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 1_000_000) throw new Error("body too large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString();
}

export function startServer(onUpdate: (update: Update) => void) {
  const server = createServer(async (req, res) => {
    const end = (status: number, body = "") => res.writeHead(status, { "content-type": "text/plain" }).end(body);
    if ((req.method === "GET" || req.method === "HEAD") && (req.url === "/health" || req.url === "/")) return end(200, "ok");
    if (req.method !== "POST" || req.url !== "/telegram") return end(404);
    if (!validSecret(req.headers["x-telegram-bot-api-secret-token"])) return end(401);
    try {
      const update = JSON.parse(await readBody(req)) as Update;
      end(200); // answer at once so Telegram never re-sends a slow purchase
      onUpdate(update);
    } catch {
      if (!res.writableEnded) end(400);
    }
  });
  server.listen(config.port, () => console.log(`Listening on :${config.port}`));
  return server;
}
