import { resolve } from "node:path";
import wweb from "whatsapp-web.js";
import { showMenu } from "./common.js";
import { config } from "./config.js";
import { handle, send, setSender } from "./router.js";
import { MongoSessionStore } from "./session-store.js";
import { enqueue, firstSighting } from "./session.js";

const { Client, LocalAuth, RemoteAuth } = wweb;

export type Status = "starting" | "qr" | "ready" | "disconnected";

export const wa = {
  status: "starting" as Status,
  /** The latest login QR code, while waiting to be linked. */
  qr: "",
};

const CLIENT_ID = "flexihost";
const dataPath = resolve(".wwebjs_auth");
const store = config.sessionMongoUri ? new MongoSessionStore(config.sessionMongoUri, dataPath) : null;

export const client = new Client({
  authStrategy: store
    ? new RemoteAuth({ store, clientId: CLIENT_ID, dataPath, backupSyncIntervalMs: 5 * 60_000 })
    : new LocalAuth({ clientId: CLIENT_ID, dataPath }),
  puppeteer: {
    headless: true,
    executablePath: config.chromePath,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      "--no-zygote",
      "--disable-extensions",
      "--no-first-run",
      "--mute-audio",
    ],
  },
});

/** Only one-to-one chats with people: not groups, channels, broadcasts or status. */
const isPersonal = (id: string) => /^\d{5,20}@(c\.us|lid)$/.test(id);

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

setSender(async (chat, text) => {
  // Look like a person typing, never a burst.
  try {
    const c = await client.getChatById(chat);
    await c.sendSeen();
    await c.sendStateTyping();
  } catch {}
  await pause(600 + Math.min(text.length, 400));
  await client.sendMessage(chat, text, { linkPreview: false });
});

client.on("qr", (qr) => {
  wa.status = "qr";
  wa.qr = qr;
  console.log("[wa] waiting to be linked: open /qr and scan it with the bot phone");
});

client.on("authenticated", () => console.log("[wa] authenticated"));
client.on("remote_session_saved", () => console.log("[wa] login saved to MongoDB"));

client.on("ready", () => {
  wa.status = "ready";
  wa.qr = "";
  console.log(`[wa] connected as ${client.info?.wid?.user ?? "?"}`);
  catchUp().catch((err) => console.error("[wa] catch-up", err));
});

client.on("auth_failure", (msg) => {
  console.error("[wa] login failed:", msg);
  exitSoon();
});

client.on("disconnected", (reason) => {
  wa.status = "disconnected";
  console.error("[wa] disconnected:", reason);
  // On LOGOUT the library deletes the saved login itself and shows a new QR code: keep running.
  // Any other reason destroys the client, so let Render restart the service.
  if (reason !== "LOGOUT") exitSoon();
});

/** Render restarts the service; give logs a moment to flush. */
function exitSoon() {
  setTimeout(() => process.exit(1), 2000);
}

const startedAt = Date.now();

client.on("message", (msg) => {
  if (msg.fromMe || msg.isStatus || msg.broadcast || !isPersonal(msg.from)) return;
  if (!firstSighting(msg.id._serialized)) return;
  // Old messages replayed on reconnect are handled by catchUp, not one by one.
  if (Date.now() / 1000 - msg.timestamp > 120) return;
  const chat = msg.from;
  enqueue(chat, async () => {
    if (msg.type !== "chat") {
      await send(chat, "I can only read text. Send *menu* to see what I can do.");
      return;
    }
    await handle(chat, msg.body ?? "");
  });
});

/**
 * Messages sent while the bot was restarting may never raise "message". Reply once to private chats
 * with unread messages from the last 30 minutes. Steps in progress were lost, so nothing old is acted on.
 */
async function catchUp() {
  const start = startedAt / 1000;
  const chats = await client.getChats();
  for (const c of chats) {
    const id = c.id._serialized;
    // Only messages from before this start: newer ones arrive through "message".
    if (c.isGroup || !isPersonal(id) || c.unreadCount <= 0 || c.timestamp < start - 30 * 60 || c.timestamp >= start) continue;
    enqueue(id, async () => {
      await send(id, "Sorry, I was restarting and missed your message.");
      await showMenu(id);
    });
  }
}
