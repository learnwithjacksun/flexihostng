import { GrammyError, InlineKeyboard, type Api } from "grammy";
import { api } from "./api.js";
import { esc } from "./ui.js";

type Notice = { id: string; telegramId: string; title: string; status: string; phone: string | null; code: string | null };

const EVERY_MS = 15_000;

/** Tell users when their SMS code arrives, or when a number is refunded. */
export function startNotifier(telegram: Api) {
  let failing = false;
  const sent = new Set<string>(); // don't resend if only the acknowledgement failed

  async function tick() {
    try {
      const { items } = await api<{ items: Notice[] }>("/api/bot/notifications");
      const done: string[] = [];
      for (const n of items) {
        if (!sent.has(n.id)) {
          const text = n.code
            ? `📩 <b>Code received</b>\n${esc(n.title)}\nNumber: <code>${esc(n.phone)}</code>\nCode: <code>${esc(n.code)}</code>`
            : `↩️ No code arrived for <b>${esc(n.title)}</b>. You've been refunded.`;
          try {
            await telegram.sendMessage(n.telegramId, text, {
              parse_mode: "HTML",
              reply_markup: new InlineKeyboard().text("View order", `o:view:${n.id}`),
            });
          } catch (err) {
            if (!(err instanceof GrammyError && err.error_code === 403)) continue; // retry next time unless blocked
          }
          sent.add(n.id);
          if (sent.size > 1000) sent.delete(sent.values().next().value!);
        }
        done.push(n.id);
      }
      if (done.length) await api("/api/bot/notifications/ack", { body: { ids: done } });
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
