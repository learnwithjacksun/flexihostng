import { Composer, InlineKeyboard, type Context } from "grammy";
import { api, cached } from "../api.js";
import { confirm, purchase } from "../common.js";
import { resetStep, stateOf } from "../session.js";
import { clip, esc, grid, menuButton, naira, pager, platformOf, show } from "../ui.js";
import { showOrder } from "./orders.js";

type Item = { id: string; name: string; per1000: number; min: number; max: number };
type Catalog = { categories: { name: string; items: Item[] }[] };
type Row = Item & { category: string; platform: ReturnType<typeof platformOf> };

const PATH = "/api/boosting/services";
const PAGE = 8;

const flatten = (catalog: Catalog): Row[] =>
  catalog.categories.flatMap((c) => {
    const platform = platformOf(`${c.name} ${c.items[0]?.name ?? ""}`);
    return c.items.map((i) => ({ ...i, category: c.name, platform }));
  });
const rows = async () => flatten(await cached<Catalog>(PATH, 60_000));
const find = async (id?: string) => (await rows()).find((r) => r.id === id);

const restart = (ctx: Context) => show(ctx, "Let's start again.", new InlineKeyboard().text("🚀 Boost", "b:home"));

export const boost = new Composer();

boost.callbackQuery("b:home", async (ctx) => {
  resetStep(ctx);
  const all = await rows();
  if (!all.length) return show(ctx, "No boosting services are available yet.", menuButton());
  const counts = new Map<string, { label: string; n: number }>();
  for (const r of all) {
    const e = counts.get(r.platform.key) ?? { label: `${r.platform.emoji} ${r.platform.label}`, n: 0 };
    e.n++;
    counts.set(r.platform.key, e);
  }
  const kb = grid(
    new InlineKeyboard(),
    [...counts].sort((a, b) => b[1].n - a[1].n).map(([key, e]) => [`${e.label} (${e.n})`, `bp:${key}:1`]),
  ).text("🏠 Menu", "menu");
  const s = stateOf(ctx);
  s.boost = { platform: "", query: "" };
  s.step = "boostSearch";
  await show(ctx, "🚀 <b>Boosting</b>\n\nPick a platform, or <b>type</b> to search services (e.g. followers).", kb);
});

async function list(ctx: Context, platform: string, query: string, page: number) {
  const q = query.toLowerCase();
  const found = (await rows()).filter(
    (r) => (!platform || r.platform.key === platform) && (!q || `${r.name} ${r.category}`.toLowerCase().includes(q)),
  );
  const s = stateOf(ctx);
  s.boost = { platform, query };
  s.step = "boostSearch";
  if (!found.length) return show(ctx, "No services match. Type another search.", new InlineKeyboard().text("‹ Back", "b:home"));

  const pages = Math.ceil(found.length / PAGE);
  const p = Math.min(Math.max(1, page), pages);
  const slice = found.slice((p - 1) * PAGE, p * PAGE);
  const text = slice
    .map(
      (r, i) =>
        `<b>${i + 1}.</b> ${r.platform.emoji} ${esc(clip(r.name, 120))}\n      ${naira(r.per1000)} per 1,000 · ${r.min.toLocaleString()}–${r.max.toLocaleString()}`,
    )
    .join("\n\n");
  const kb = grid(new InlineKeyboard(), slice.map((r, i) => [String(i + 1), `bs:${r.id}`]), 4);
  pager(kb, p, pages, (n) => `bp:${platform || "all"}:${n}`).text("‹ Back", "b:home").text("🏠 Menu", "menu");
  await show(ctx, `${text}\n\nTap a number, or type to search.`, kb);
}

boost.callbackQuery(/^bp:(\w+):(\d+)$/, async (ctx) => {
  resetStep(ctx);
  const key = ctx.match[1] === "all" ? "" : ctx.match[1]!;
  const current = stateOf(ctx).boost;
  await list(ctx, key, current?.platform === key ? current.query : "", Number(ctx.match[2]));
});

export async function onBoostSearch(ctx: Context, text: string) {
  await list(ctx, stateOf(ctx).boost?.platform ?? "", text, 1);
}

boost.callbackQuery(/^bs:([a-f0-9]{24})$/, async (ctx) => {
  resetStep(ctx);
  const r = await find(ctx.match[1]);
  if (!r) return show(ctx, "That service is no longer available.", menuButton());
  const s = stateOf(ctx);
  s.boost = { platform: r.platform.key, query: "", serviceId: r.id };
  s.step = "boostLink";
  await show(
    ctx,
    `${r.platform.emoji} <b>${esc(r.name)}</b>\n${esc(r.category)}\n${naira(r.per1000)} per 1,000 · min ${r.min.toLocaleString()} · max ${r.max.toLocaleString()}\n\n🔗 Send the link to boost.`,
    new InlineKeyboard().text("‹ Back", "b:home").text("🏠 Menu", "menu"),
  );
});

export async function onBoostLink(ctx: Context, text: string) {
  const s = stateOf(ctx);
  const r = await find(s.boost?.serviceId);
  if (!r) return restart(ctx);
  if (text.length < 4 || text.length > 500 || /\s/.test(text)) {
    await ctx.reply("Send a single valid link, or /cancel.");
    return;
  }
  s.boost!.link = text;
  s.step = "boostQty";
  const presets = [r.min, r.min * 5, r.min * 10, r.min * 50].filter((n) => n <= r.max);
  await show(
    ctx,
    `How many? Tap or type a number between <b>${r.min.toLocaleString()}</b> and <b>${r.max.toLocaleString()}</b>.`,
    grid(new InlineKeyboard(), presets.map((n) => [n.toLocaleString(), `bq:${n}`]), 4).text("🏠 Menu", "menu"),
  );
}

export async function onBoostQty(ctx: Context, text: string) {
  const s = stateOf(ctx);
  const r = await find(s.boost?.serviceId);
  const link = s.boost?.link;
  if (!r || !link) return restart(ctx);
  const qty = Number(text.replace(/[,\s]/g, ""));
  if (!Number.isInteger(qty) || qty < r.min || qty > r.max) {
    await ctx.reply(`Enter a whole number between ${r.min.toLocaleString()} and ${r.max.toLocaleString()}.`);
    return;
  }
  await review(ctx, r, link, qty);
}

boost.callbackQuery(/^bq:(\d+)$/, (ctx) => onBoostQty(ctx, ctx.match[1]!));

async function review(ctx: Context, r: Row, link: string, qty: number, note = ""): Promise<void> {
  const total = Math.ceil((r.per1000 * qty) / 1000); // same formula as the website
  await confirm(
    ctx,
    `${note}${r.platform.emoji} <b>${esc(r.name)}</b>\nLink: ${esc(link)}\nQuantity: ${qty.toLocaleString()}\n\nTotal: <b>${naira(total)}</b>\n<i>${naira(r.per1000)} per 1,000</i>`,
    async (c) => {
      const now = flatten(await api<Catalog>(PATH)).find((x) => x.id === r.id);
      if (!now) return show(c, "That service is no longer available.", menuButton());
      if (qty < now.min || qty > now.max) return show(c, "The quantity limits changed. Please start again.", menuButton());
      if (now.per1000 !== r.per1000) return review(c, now, link, qty, "⚠️ The price changed.\n\n");
      const id = await purchase(c, "/api/orders/boosting", { serviceId: r.id, link, quantity: qty });
      if (id) await showOrder(c, id, "✅ Order placed.\n");
    },
  );
}
