import { api, cached, type Order } from "../api.js";
import { confirm, purchase, showMenu } from "../common.js";
import { bold, clip, italic, naira, plain, platformOf } from "../format.js";
import { choices, say, send } from "../router.js";
import { stateOf, type Action, type Listing } from "../session.js";
import { sendCredentials, showOrder } from "./orders.js";

type Resp = { categories: { id: string; name: string }[]; items: Listing[]; page: number; lastPage: number };

const PAGE = 8;
const path = (category: string, query: string, page: number) =>
  `/api/accounts/listings?search=${encodeURIComponent(query)}&category=${encodeURIComponent(category)}&page=${page}`;
/** The website returns 24 per page; we show them 8 at a time (same as bot/src/flows/accounts.ts). */
const apiPageFor = (page: number) => Math.floor((page - 1) / 3) + 1;

export async function home(chat: string) {
  stateOf(chat).pending = undefined;
  const { categories } = await cached<Resp>(path("", "", 1), 60_000);
  const c = choices([
    ["📋 All accounts", () => list(chat, "", "", 1)],
    ...categories
      .filter((cat) => !cat.id.includes(":"))
      .map((cat): [string, Action] => [clip(`${platformOf(cat.name).emoji} ${plain(cat.name)}`, 40), () => list(chat, cat.id, "", 1)]),
  ]);
  await say(chat, `🛒 *Social media accounts*\n\nPick a category, or *type* to search.\n\n${c.text}\n0. Menu`, {
    options: c.options,
    onText: (text) => list(chat, "", text.slice(0, 100), 1),
  });
}

/** Listings, 8 per page. 9 is the next page; 0 goes to the previous page, or back to categories. */
async function list(chat: string, category: string, query: string, page: number): Promise<unknown> {
  const source = path(category, query, apiPageFor(page));
  const d = await cached<Resp>(source, 30_000);
  const offset = ((page - 1) % 3) * PAGE;
  const items = d.items.slice(offset, offset + PAGE);
  const onText = (text: string) => list(chat, category, text.slice(0, 100), 1);
  const back = page > 1 ? () => list(chat, category, query, page - 1) : () => home(chat);
  if (!items.length) return say(chat, "No accounts found. Type another search, or *0* to go back.", { back, onText });

  const here = () => list(chat, category, query, page);
  const lines = items.map(
    (l, i) =>
      `*${i + 1}.* ${platformOf(l.title).emoji} ${plain(clip(l.title, 100))}\n      ${naira(l.price)} · ${l.stock > 0 ? `${l.stock} in stock` : "sold out"}`,
  );
  const options = new Map<string, Action>(items.map((l, i) => [String(i + 1), () => pick(chat, l, source, here)]));
  if (d.items.length > offset + PAGE || d.page < d.lastPage) {
    lines.push("*9.* Next page ›");
    options.set("9", () => list(chat, category, query, page + 1));
  }
  await say(chat, `🛒 *Accounts* (page ${page})\n\n${lines.join("\n\n")}\n*0.* ‹ Back\n\nReply with a number, or type to search.`, {
    options,
    back,
    onText,
  });
}

async function pick(chat: string, item: Listing, source: string, back: Action) {
  if (item.stock <= 0) {
    await send(chat, "That one is sold out. Pick another, or *0* to go back.");
    return;
  }
  const max = Math.min(item.stock, 100);
  await say(
    chat,
    `${platformOf(item.title).emoji} ${bold(item.title)}\n${item.description ? `${plain(clip(item.description, 600))}\n` : ""}\n${naira(item.price)} each · ${item.stock} in stock\n\nHow many? Type a number from 1 to ${max}, or *0* to go back.`,
    { back, onText: (text) => onQty(chat, item, source, max, text) },
  );
}

async function onQty(chat: string, item: Listing, source: string, max: number, text: string) {
  const qty = Number(text);
  if (!Number.isInteger(qty) || qty < 1 || qty > max) {
    await send(chat, `Enter a whole number from 1 to ${max}.`);
    return;
  }
  await review(chat, item, qty, source);
}

async function review(chat: string, item: Listing, qty: number, source: string, note = ""): Promise<void> {
  await confirm(
    chat,
    `${note}${platformOf(item.title).emoji} ${bold(item.title)}\nQuantity: ${qty}\n\nTotal: ${bold(naira(item.price * qty))}\n${italic(`${naira(item.price)} each`)}`,
    async () => {
      const now = (await api<Resp>(source)).items.find((l) => l.slug === item.slug);
      if (!now || now.stock < qty) {
        await send(chat, "The stock changed. Please browse again.");
        return showMenu(chat);
      }
      if (now.price !== item.price) return review(chat, now, qty, source, "⚠️ The price changed.\n\n");
      const id = await purchase(chat, "/api/orders/accounts", { slug: item.slug, quantity: qty });
      if (!id) return;
      await showOrder(chat, id, "✅ Purchase complete.\n");
      const { order } = await api<{ order: Order }>(`/api/orders/${id}`, { user: chat });
      await sendCredentials(chat, order.accounts ?? []);
    },
    () => home(chat),
  );
}
