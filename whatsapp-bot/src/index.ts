import { client, wa } from "./client.js";
import { startNotifier } from "./notifier.js";
import { startServer } from "./server.js";
import { drain } from "./session.js";

const server = startServer();
startNotifier(() => wa.status === "ready");

console.log("[wa] starting WhatsApp Web…");
client.initialize().catch((err) => {
  console.error("[wa] could not start:", err);
  process.exit(1);
});

// On redeploys, stop taking messages and let work in progress finish before exiting.
async function shutdown() {
  server.close();
  await Promise.race([drain(), new Promise((r) => setTimeout(r, 25_000))]);
  await client.destroy().catch(() => {});
  process.exit(0);
}
process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
