import { Composer, InlineKeyboard, type Context } from "grammy";
import { api, type Order } from "../api.js";
import { resetStep } from "../session.js";
import { clip, esc, menuButton, naira, pager, show } from "../ui.js";

export const orders = new Composer();

const ICON: Record<string, string> = { processing: "⏳", active: "🔄", completed: "✅", failed: "❌", refunded: "↩️", review: "🔍" };
const KIND = { smm: "🚀", numbers: "📱", accounts: "🛒" };

/** Relative time only, so the bot server's timezone never shows up. Refreshed on every "Check code" tap. */
function expiryLine(expiresAt: string | null) {
  if (!expiresAt) return false;
  const ms = new Date(expiresAt).getTime() - Date.now();
  if (!Number.isFinite(ms)) return false;
  if (ms <= 0) return "⏳ This number has expired. If no code came in, your refund is on its way.";
  const min = Math.ceil(ms / 60_000);
  return `⏳ Expires in ${min <= 1 ? "less than a minute" : `about ${min} min`}. Tap Check code to refresh.`;
}

export async function showOrder(ctx: Context, id: string, note = "") {
  const { order: o } = await api<{ order: Order }>(`/api/orders/${id}`, { user: ctx.from!.id });
  const lines = [
    note,
    `${KIND[o.kind]} <b>${esc(o.title)}</b>`,
    `${ICON[o.status] ?? ""} ${esc(o.status)}${o.refunded ? " (refunded)" : ""}`,
    `Paid: <b>${naira(o.price)}</b>`,
    o.phone && `Number: <code>${esc(o.phone)}</code>`,
    o.code
      ? `Code: <code>${esc(o.code)}</code>`
      : o.kind === "numbers" && o.status === "active" && "Waiting for the SMS… I'll message you when it arrives.",
    !o.code && o.kind === "numbers" && o.status === "active" && expiryLine(o.expiresAt),
    o.link && `Link: ${esc(o.link)}`,
    o.kind === "smm" && `Quantity: ${o.quantity.toLocaleString()}`,
    o.providerStatus && `Progress: ${esc(o.providerStatus)}`,
    `Ref: <code>${esc(o.reference)}</code>`,
  ];
  const kb = new InlineKeyboard();
  if (o.status === "active") kb.text(o.kind === "numbers" ? "🔄 Check code" : "🔄 Refresh", `o:view:${o.id}`).row();
  if (o.kind === "numbers" && o.status === "active") kb.text("✖️ Cancel & refund", `o:cancel:${o.id}`).row();
  if (o.accounts?.length) kb.text("🔑 Show login details", `o:secret:${o.id}`).row();
  kb.text("📦 My orders", "o:list:1").text("🏠 Menu", "menu");
  await show(ctx, lines.filter(Boolean).join("\n"), kb);
}

orders.callbackQuery(/^o:list:(\d+)$/, async (ctx) => {
  resetStep(ctx);
  const d = await api<{ items: Order[]; page: number; totalPages: number }>(`/api/orders?page=${ctx.match[1]}`, { user: ctx.from.id });
  if (!d.items.length) return show(ctx, "You have no orders yet.", menuButton());
  const kb = new InlineKeyboard();
  for (const o of d.items) kb.text(clip(`${ICON[o.status] ?? ""} ${KIND[o.kind]} ${o.title}`, 55), `o:view:${o.id}`).row();
  pager(kb, d.page, d.totalPages, (p) => `o:list:${p}`).text("🏠 Menu", "menu");
  await show(ctx, "<b>My orders</b>", kb);
});

orders.callbackQuery(/^o:view:([a-f0-9]{24})$/, (ctx) => showOrder(ctx, ctx.match[1]!));

orders.callbackQuery(/^o:cancel:([a-f0-9]{24})$/, async (ctx) => {
  const id = ctx.match[1]!;
  await api(`/api/orders/${id}/cancel`, { user: ctx.from.id, body: {} });
  // The user already knows, so skip the automatic "refunded" message.
  await api("/api/bot/notifications/ack", { body: { ids: [id] } }).catch(() => {});
  await showOrder(ctx, id, "↩️ Cancelled and refunded to your wallet.\n");
});

orders.callbackQuery(/^o:secret:([a-f0-9]{24})$/, async (ctx) => {
  const { order } = await api<{ order: Order }>(`/api/orders/${ctx.match[1]}`, { user: ctx.from.id });
  await sendCredentials(ctx, order.accounts ?? []);
});

/** Hidden behind a spoiler and protected from forwarding. Split to fit Telegram's message limit. */
export async function sendCredentials(ctx: Context, accounts: string[]) {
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
  for (const chunk of chunks) {
    await ctx.reply(`🔑 Tap to reveal:\n<tg-spoiler>${esc(chunk)}</tg-spoiler>`, { parse_mode: "HTML", protect_content: true });
  }
}
