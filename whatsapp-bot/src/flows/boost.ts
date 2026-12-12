import { api, cached } from "../api.js";
import { confirm, purchase, showMenu } from "../common.js";
import { bold, clip, italic, naira, plain, platformOf } from "../format.js";
import { choices, say, send } from "../router.js";
import { stateOf, type Action } from "../session.js";
import { showOrder } from "./orders.js";

type Item = { id: string; name: string; per1000: number; min: number; max: number };
type Catalog = { categories: { name: string; items: Item[] }[] };
type Row = Item & { category: string; platform: ReturnType<typeof platformOf> };

const PATH = "/api/boosting/services";
const PAGE = 8;

// Same as bot/src/flows/boost.ts.
const flatten = (catalog: Catalog): Row[] =>
  catalog.categories.flatMap((c) => {
    const platform = platformOf(`${c.name} ${c.items[0]?.name ?? ""}`);
    return c.items.map((i) => ({ ...i, category: c.name, platform }));
  });
const rows = async () => flatten(await cached<Catalog>(PATH, 60_000));

export async function home(chat: string) {
  stateOf(chat).pending = undefined;
  const all = await rows();
  if (!all.length) return say(chat, "No boosting services are available yet.\n\nSend *menu* for the main menu.");
  const counts = new Map<string, { label: string; n: number }>();
  for (const r of all) {
    const e = counts.get(r.platform.key) ?? { label: `${r.platform.emoji} ${r.platform.label}`, n: 0 };
    e.n++;
    counts.set(r.platform.key, e);
  }
  const c = choices(
    [...counts].sort((a, b) => b[1].n - a[1].n).map(([key, e]): [string, Action] => [`${e.label} (${e.n})`, () => list(chat, key, "", 1)]),
  );
  await say(chat, `🚀 *Boosting*\n\nPick a platform, or *type* to search services (e.g. followers).\n\n${c.text}\n0. Menu`, {
    options: c.options,
    onText: (text) => list(chat, "", text, 1),
  });
}

/** Services, 8 per page. 9 is the next page; 0 goes to the previous page, or back to platforms. */
async function list(chat: string, platform: string, query: string, page: number): Promise<unknown> {
  const q = query.toLowerCase();
  const found = (await rows()).filter(
    (r) => (!platform || r.platform.key === platform) && (!q || `${r.name} ${r.category}`.toLowerCase().includes(q)),
  );
  const onText = (text: string) => list(chat, platform, text, 1);
  if (!found.length) {
    return say(chat, "No services match. Type another search, or *0* to go back.", { back: () => home(chat), onText });
  }

  const pages = Math.ceil(found.length / PAGE);
  const p = Math.min(Math.max(1, page), pages);
  const slice = found.slice((p - 1) * PAGE, p * PAGE);
  const lines = slice.map(
    (r, i) =>
      `*${i + 1}.* ${r.platform.emoji} ${plain(clip(r.name, 120))}\n      ${naira(r.per1000)} per 1,000 · ${r.min.toLocaleString()}–${r.max.toLocaleString()}`,
  );
  const options = new Map<string, Action>(slice.map((r, i) => [String(i + 1), () => pickService(chat, r, () => list(chat, platform, query, p))]));
  if (p < pages) {
    lines.push(`*9.* Next page ›`);
    options.set("9", () => list(chat, platform, query, p + 1));
  }
  const pageLine = pages > 1 ? ` (page ${p} of ${pages})` : "";
  await say(chat, `🚀 *Services*${pageLine}\n\n${lines.join("\n\n")}\n*0.* ‹ Back\n\nReply with a number, or type to search.`, {
    options,
    back: p > 1 ? () => list(chat, platform, query, p - 1) : () => home(chat),
    onText,
  });
}

async function pickService(chat: string, r: Row, back: Action) {
  await say(
    chat,
    `${r.platform.emoji} ${bold(r.name)}\n${plain(r.category)}\n${naira(r.per1000)} per 1,000 · min ${r.min.toLocaleString()} · max ${r.max.toLocaleString()}\n\n🔗 Send the link to boost, or *0* to go back.`,
    { back, onText: (text) => onLink(chat, r, text, back) },
  );
}

async function onLink(chat: string, r: Row, link: string, back: Action) {
  if (link.length < 4 || link.length > 500 || /\s/.test(link)) {
    await send(chat, "Send a single valid link, or *cancel*.");
    return;
  }
  await say(
    chat,
    `How many? Type a number between ${bold(r.min.toLocaleString())} and ${bold(r.max.toLocaleString())}.`,
    { back: () => pickService(chat, r, back), onText: (text) => onQty(chat, r, link, text) },
  );
}

async function onQty(chat: string, r: Row, link: string, text: string) {
  const qty = Number(text.replace(/[,\s]/g, ""));
  if (!Number.isInteger(qty) || qty < r.min || qty > r.max) {
    await send(chat, `Enter a whole number between ${r.min.toLocaleString()} and ${r.max.toLocaleString()}.`);
    return;
  }
  await review(chat, r, link, qty);
}

async function review(chat: string, r: Row, link: string, qty: number, note = ""): Promise<void> {
  const total = Math.ceil((r.per1000 * qty) / 1000); // same formula as the website
  await confirm(
    chat,
    `${note}${r.platform.emoji} ${bold(r.name)}\nLink: ${link}\nQuantity: ${qty.toLocaleString()}\n\nTotal: ${bold(naira(total))}\n${italic(`${naira(r.per1000)} per 1,000`)}`,
    async () => {
      const now = flatten(await api<Catalog>(PATH)).find((x) => x.id === r.id);
      if (!now) {
        await send(chat, "That service is no longer available.");
        return showMenu(chat);
      }
      if (qty < now.min || qty > now.max) {
        await send(chat, "The quantity limits changed. Please start again.");
        return showMenu(chat);
      }
      if (now.per1000 !== r.per1000) return review(chat, now, link, qty, "⚠️ The price changed.\n\n");
      const id = await purchase(chat, "/api/orders/boosting", { serviceId: r.id, link, quantity: qty });
      if (id) await showOrder(chat, id, "✅ Order placed.\n");
    },
    () => home(chat),
  );
}
