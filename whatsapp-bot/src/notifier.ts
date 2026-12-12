// Ported from bot/src/notifier.ts. The WhatsApp key gets this app's users and its own "notified" field.
import { api } from "./api.js";
import { bold, mono } from "./format.js";
import { send } from "./router.js";

type Notice = { id: string; chatId: string; title: string; status: string; phone: string | null; code: string | null };

const EVERY_MS = 15_000;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Tell users when their SMS code arrives, or when a number is refunded. */
export function startNotifier(isReady: () => boolean) {
  let failing = false;
  const sent = new Set<string>(); // don't resend if only the acknowledgement failed

  async function tick() {
    try {
      if (!isReady()) return;
      const { items } = await api<{ items: Notice[] }>("/api/bot/notifications");
      const done: string[] = [];
      for (const n of items) {
        if (!sent.has(n.id)) {
          const text = n.code
            ? `📩 *Code received*\n${bold(n.title)}\nNumber: ${mono(n.phone)}\nCode: ${mono(n.code)}\n\nSend *orders* to see your orders.`
            : `↩️ No code arrived for ${bold(n.title)}. You've been refunded.`;
          try {
            await send(n.chatId, text);
          } catch (err) {
            console.error("[notifier] send", (err as Error).message);
            continue; // try again next round
          }
          sent.add(n.id);
          if (sent.size > 1000) sent.delete(sent.values().next().value!);
          await pause(1000); // at most one notice a second
        }
        done.push(n.id);
      }
      if (done.length) await api("/api/bot/notifications/ack", { body: { ids: done } });
      if (failing) console.log("[notifier] recovered");
      failing = false;
    } catch (err) {
      if (!failing) console.error("[notifier]", (err as Error).message); // log once per outage
      failing = true;
    } finally {
      setTimeout(tick, EVERY_MS).unref();
    }
  }
  setTimeout(tick, 5000).unref();
}
