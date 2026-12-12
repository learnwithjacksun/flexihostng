import { api, type Order } from "../api.js";
import { bold, clip, mono, naira, plain } from "../format.js";
import { choices, say, send } from "../router.js";
import { stateOf, type Action } from "../session.js";

const ICON: Record<string, string> = { processing: "⏳", active: "🔄", completed: "✅", failed: "❌", refunded: "↩️", review: "🔍" };
const KIND = { smm: "🚀", numbers: "📱", accounts: "🛒" };

/** Relative time only, so the bot server's timezone never shows up. */
function expiryLine(expiresAt: string | null) {
  if (!expiresAt) return false;
  const ms = new Date(expiresAt).getTime() - Date.now();
  if (!Number.isFinite(ms)) return false;
  if (ms <= 0) return "⏳ This number has expired. If no code came in, your refund is on its way.";
  const min = Math.ceil(ms / 60_000);
  return `⏳ Expires in ${min <= 1 ? "less than a minute" : `about ${min} min`}.`;
}

export async function listOrders(chat: string, page: number) {
  stateOf(chat).pending = undefined;
  const d = await api<{ items: Order[]; page: number; totalPages: number }>(`/api/orders?page=${page}`, { user: chat });
  if (!d.items.length) return say(chat, "You have no orders yet.\n\nSend *menu* for the main menu.");
  const items: [string, Action][] = d.items.map((o) => [
    `${ICON[o.status] ?? ""} ${KIND[o.kind]} ${plain(clip(o.title, 55))}`,
    () => showOrder(chat, o.id),
  ]);
  if (d.page < d.totalPages) items.push(["Next page ›", () => listOrders(chat, d.page + 1)]);
  const c = choices(items);
  const pageLine = d.totalPages > 1 ? ` (page ${d.page} of ${d.totalPages})` : "";
  await say(chat, `📦 *My orders*${pageLine}\n\n${c.text}\n0. ${d.page > 1 ? "‹ Previous page" : "Menu"}`, {
    options: c.options,
    back: d.page > 1 ? () => listOrders(chat, d.page - 1) : undefined,
  });
}

export async function showOrder(chat: string, id: string, note = "") {
  const { order: o } = await api<{ order: Order }>(`/api/orders/${id}`, { user: chat });
  const active = o.status === "active";
  const lines = [
    note,
    `${KIND[o.kind]} ${bold(o.title)}`,
    `${ICON[o.status] ?? ""} ${plain(o.status)}${o.refunded ? " (refunded)" : ""}`,
    `Paid: ${bold(naira(o.price))}`,
    o.phone && `Number: ${mono(o.phone)}`,
    o.code ? `Code: ${mono(o.code)}` : o.kind === "numbers" && active && "Waiting for the SMS… I'll message you when it arrives.",
    !o.code && o.kind === "numbers" && active && expiryLine(o.expiresAt),
    o.link && `Link: ${o.link}`,
    o.kind === "smm" && `Quantity: ${o.quantity.toLocaleString()}`,
    o.providerStatus && `Progress: ${plain(o.providerStatus)}`,
    `Ref: ${mono(o.reference)}`,
  ];
  const actions: [string, Action][] = [];
  if (active) actions.push([o.kind === "numbers" ? "🔄 Check code" : "🔄 Refresh", () => showOrder(chat, o.id)]);
  if (o.kind === "numbers" && active) actions.push(["✖️ Cancel & refund", () => cancel(chat, o.id)]);
  if (o.accounts?.length) actions.push(["🔑 Show login details", () => sendCredentials(chat, o.accounts ?? [])]);
  actions.push(["📦 My orders", () => listOrders(chat, 1)]);
  const c = choices(actions);
  await say(chat, `${lines.filter(Boolean).join("\n")}\n\n${c.text}\n0. Menu`, { options: c.options });
}

async function cancel(chat: string, id: string) {
  await api(`/api/orders/${id}/cancel`, { user: chat, body: {} });
  // The user already knows, so skip the automatic "refunded" message.
  await api("/api/bot/notifications/ack", { body: { ids: [id] } }).catch(() => {});
  await showOrder(chat, id, "↩️ Cancelled and refunded to your wallet.\n");
}

/**
 * WhatsApp has no spoiler or forward protection: plain messages with a warning.
 * Monospace keeps characters like * and _ from being read as formatting.
 */
export async function sendCredentials(chat: string, accounts: string[]) {
  const chunks: string[] = [];
  let current = "";
  for (const raw of accounts.map(String)) {
    for (let i = 0; i < raw.length; i += 3000) {
      const part = raw.slice(i, i + 3000);
      if (current && current.length + part.length > 3000) {
        chunks.push(current);
        current = "";
      }
      current += `${current ? "\n\n" : ""}${part}`;
    }
  }
  if (current) chunks.push(current);
  if (!chunks.length) return send(chat, "No login details on this order.");
  await send(chat, "🔑 *Login details below.* Keep them private: save them somewhere safe, then delete these messages.");
  for (const chunk of chunks) await send(chat, chunk.includes("```") ? chunk : "```" + chunk + "```");
}
