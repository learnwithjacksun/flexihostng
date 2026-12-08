import { Composer, InlineKeyboard, type Context } from "grammy";
import { api, cached, type Order } from "../api.js";
import { confirm, purchase } from "../common.js";
import { resetStep, stateOf, type Listing } from "../session.js";
import { clip, esc, grid, menuButton, naira, platformOf, show } from "../ui.js";
import { sendCredentials, showOrder } from "./orders.js";

type Resp = { categories: { id: string; name: string }[]; items: Listing[]; page: number; lastPage: number };

const PAGE = 8;
const path = (category: string, query: string, page: number) =>
  `/api/accounts/listings?search=${encodeURIComponent(query)}&category=${encodeURIComponent(category)}&page=${page}`;
/** The website returns 24 per page; we show them 8 at a time. */
const apiPageFor = (page: number) => Math.floor((page - 1) / 3) + 1;
const newVersion = () => Date.now() % 1_000_000_000;

export const accounts = new Composer();

accounts.callbackQuery("a:home", async (ctx) => {
  resetStep(ctx);
  const { categories } = await cached<Resp>(path("", "", 1), 60_000);
  const kb = grid(
    new InlineKeyboard().text("📋 All accounts", "ac::1").row(),
    categories
      .filter((c) => !c.id.includes(":") && Buffer.byteLength(`ac:${c.id}:1`) <= 64)
      .map((c) => [clip(`${platformOf(c.name).emoji} ${c.name}`, 30), `ac:${c.id}:1`]),
  ).text("🏠 Menu", "menu");
  const s = stateOf(ctx);
  s.accounts = { category: "", query: "", page: 1, version: newVersion(), items: [] };
  s.step = "accountSearch";
  await show(ctx, "🛒 <b>Social media accounts</b>\n\nPick a category, or <b>type</b> to search.", kb);
});

async function list(ctx: Context, category: string, query: string, page: number) {
  const d = await cached<Resp>(path(category, query, apiPageFor(page)), 30_000);
  const offset = ((page - 1) % 3) * PAGE;
  const items = d.items.slice(offset, offset + PAGE);
  const s = stateOf(ctx);
  const version = newVersion();
  s.accounts = { category, query, page, version, items };
  s.step = "accountSearch";
  if (!items.length) return show(ctx, "No accounts found. Type another search.", new InlineKeyboard().text("‹ Back", "a:home"));

  const text = items
    .map(
      (l, i) =>
        `<b>${i + 1}.</b> ${platformOf(l.title).emoji} ${esc(clip(l.title, 100))}\n      ${naira(l.price)} · ${l.stock > 0 ? `${l.stock} in stock` : "sold out"}`,
    )
    .join("\n\n");
  const kb = grid(new InlineKeyboard(), items.map((_, i) => [String(i + 1), `as:${version}:${i}`]), 4);
  if (page > 1) kb.text("‹ Prev", `ag:${page - 1}`);
  if (d.items.length > offset + PAGE || d.page < d.lastPage) kb.text("Next ›", `ag:${page + 1}`);
  kb.row().text("‹ Back", "a:home").text("🏠 Menu", "menu");
  await show(ctx, `${text}\n\nTap a number, or type to search.`, kb);
}

accounts.callbackQuery(/^ac:([^:]*):(\d+)$/, async (ctx) => {
  resetStep(ctx);
  await list(ctx, ctx.match[1]!, "", Number(ctx.match[2]));
});

accounts.callbackQuery(/^ag:(\d+)$/, async (ctx) => {
  resetStep(ctx);
  const a = stateOf(ctx).accounts;
  await list(ctx, a?.category ?? "", a?.query ?? "", Number(ctx.match[1]));
});

export async function onAccountSearch(ctx: Context, text: string) {
  await list(ctx, stateOf(ctx).accounts?.category ?? "", text.slice(0, 100), 1);
}

accounts.callbackQuery(/^as:(\d+):(\d+)$/, async (ctx) => {
  resetStep(ctx);
  const s = stateOf(ctx);
  const a = s.accounts;
  const item = a && a.version === Number(ctx.match[1]) ? a.items[Number(ctx.match[2])] : undefined;
  if (!a || !item) return show(ctx, "That list is out of date.", new InlineKeyboard().text("🛒 Browse again", "a:home"));
  if (item.stock <= 0) return show(ctx, "That one is sold out.", new InlineKeyboard().text("‹ Back", `ag:${a.page}`));
  a.picked = item;
  s.step = "accountQty";
  const max = Math.min(item.stock, 100);
  const kb = grid(new InlineKeyboard(), [1, 2, 5, 10].filter((n) => n <= max).map((n) => [String(n), `aq:${n}`]), 4)
    .text("‹ Back", `ag:${a.page}`)
    .text("🏠 Menu", "menu");
  await show(
    ctx,
    `${platformOf(item.title).emoji} <b>${esc(item.title)}</b>\n${item.description ? `${esc(clip(item.description, 600))}\n` : ""}\n${naira(item.price)} each · ${item.stock} in stock\n\nHow many? Tap or type (1–${max}).`,
    kb,
  );
});

export async function onAccountQty(ctx: Context, text: string) {
  const a = stateOf(ctx).accounts;
  const item = a?.picked;
  if (!a || !item) return show(ctx, "Let's start again.", new InlineKeyboard().text("🛒 Buy account", "a:home"));
  const qty = Number(text);
  const max = Math.min(item.stock, 100);
  if (!Number.isInteger(qty) || qty < 1 || qty > max) {
    await ctx.reply(`Enter a whole number from 1 to ${max}.`);
    return;
  }
  await review(ctx, item, qty, path(a.category, a.query, apiPageFor(a.page)));
}

accounts.callbackQuery(/^aq:(\d+)$/, (ctx) => onAccountQty(ctx, ctx.match[1]!));

async function review(ctx: Context, item: Listing, qty: number, source: string, note = ""): Promise<void> {
  await confirm(
    ctx,
    `${note}${platformOf(item.title).emoji} <b>${esc(item.title)}</b>\nQuantity: ${qty}\n\nTotal: <b>${naira(item.price * qty)}</b>\n<i>${naira(item.price)} each</i>`,
    async (c) => {
      const now = (await api<Resp>(source)).items.find((l) => l.slug === item.slug);
      if (!now || now.stock < qty) return show(c, "The stock changed. Please browse again.", menuButton());
      if (now.price !== item.price) return review(c, now, qty, source, "⚠️ The price changed.\n\n");
      const id = await purchase(c, "/api/orders/accounts", { slug: item.slug, quantity: qty });
      if (!id) return;
      await showOrder(c, id, "✅ Purchase complete.\n");
      const { order } = await api<{ order: Order }>(`/api/orders/${id}`, { user: c.from!.id });
      await sendCredentials(c, order.accounts ?? []);
    },
  );
}
