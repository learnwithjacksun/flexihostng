import { Composer, InlineKeyboard, type Context } from "grammy";
import { api, cached } from "../api.js";
import { confirm, purchase } from "../common.js";
import { resetStep, stateOf } from "../session.js";
import { clip, esc, flag, grid, menuButton, naira, platformOf, show } from "../ui.js";
import { showOrder } from "./orders.js";

type Options = { services: { code: string; name: string }[]; countries: { id: string; name: string; iso: string | null }[] };

const options = () => cached<Options>("/api/numbers/options", 5 * 60_000);

const POPULAR_SERVICES = ["whatsapp", "telegram", "instagram", "tiktok", "google", "facebook", "x", "discord"];
const POPULAR_COUNTRIES = ["US", "GB", "NG", "IN", "CA", "DE", "ZA", "GH"];

export const numbers = new Composer();

const serviceButtons = (list: Options["services"]): [string, string][] =>
  list
    .filter((s) => Buffer.byteLength(`ns:${s.code}`) <= 64)
    .map((s) => [clip(`${platformOf(s.name).emoji} ${s.name}`, 30), `ns:${s.code}`]);

const countryButtons = (list: Options["countries"]): [string, string][] =>
  list.map((c) => [clip(`${flag(c.iso)} ${c.name}`, 30), `nc:${c.id}`]);

numbers.callbackQuery("n:home", async (ctx) => {
  resetStep(ctx);
  const { services } = await options();
  const popular = POPULAR_SERVICES.flatMap((k) => services.find((s) => platformOf(s.name).key === k) ?? []);
  const kb = grid(new InlineKeyboard(), serviceButtons(popular.length ? popular : services.slice(0, 8))).text("🏠 Menu", "menu");
  stateOf(ctx).step = "numberService";
  await show(ctx, "📱 <b>Foreign Numbers</b>\n\nPick a service, or <b>type its name</b> to search.", kb);
});

export async function onNumberService(ctx: Context, text: string) {
  const q = text.toLowerCase();
  const found = (await options()).services.filter((s) => s.name.toLowerCase().includes(q)).slice(0, 10);
  const kb = grid(new InlineKeyboard(), serviceButtons(found)).text("‹ Back", "n:home");
  await show(ctx, found.length ? `Services matching “${esc(text)}”:` : `No service matches “${esc(text)}”. Type another name.`, kb);
}

numbers.callbackQuery(/^ns:(.+)$/, async (ctx) => {
  resetStep(ctx);
  const { services, countries } = await options();
  const service = services.find((s) => s.code === ctx.match[1]);
  if (!service) return show(ctx, "That service is no longer available.", menuButton());
  const s = stateOf(ctx);
  s.numberService = service;
  s.step = "numberCountry";
  const popular = POPULAR_COUNTRIES.flatMap((iso) => countries.find((c) => c.iso === iso) ?? []);
  const kb = grid(new InlineKeyboard(), countryButtons(popular.length ? popular : countries.slice(0, 8))).text("‹ Back", "n:home");
  await show(ctx, `📱 <b>${esc(service.name)}</b>\n\nPick a country, or <b>type its name</b> to search.`, kb);
});

export async function onNumberCountry(ctx: Context, text: string) {
  const q = text.toLowerCase();
  const found = (await options()).countries.filter((c) => c.name.toLowerCase().includes(q)).slice(0, 10);
  const kb = grid(new InlineKeyboard(), countryButtons(found)).text("‹ Back", "n:home");
  await show(ctx, found.length ? `Countries matching “${esc(text)}”:` : `No country matches “${esc(text)}”. Type another name.`, kb);
}

const price = (service: string, country: string) =>
  api<{ price: number; count: number }>(`/api/numbers/price?service=${encodeURIComponent(service)}&country=${encodeURIComponent(country)}`);

numbers.callbackQuery(/^nc:(.+)$/, async (ctx) => {
  const service = stateOf(ctx).numberService;
  const country = (await options()).countries.find((c) => c.id === ctx.match[1]);
  if (!service || !country) return show(ctx, "Let's start again.", new InlineKeyboard().text("📱 Get number", "n:home"));
  await quote(ctx, service, country);
});

async function quote(ctx: Context, service: Options["services"][number], country: Options["countries"][number], note = ""): Promise<void> {
  const q = await price(service.code, country.id);
  if (q.count <= 0) {
    return show(
      ctx,
      `${flag(country.iso)} No ${esc(service.name)} numbers in ${esc(country.name)} right now.`,
      new InlineKeyboard().text("‹ Other country", `ns:${service.code}`).text("🏠 Menu", "menu"),
    );
  }
  await confirm(
    ctx,
    `${note}📱 <b>${esc(service.name)}</b>\n${flag(country.iso)} ${esc(country.name)}\nAvailable: ${q.count.toLocaleString()}\nPrice: <b>${naira(q.price)}</b>`,
    async (c) => {
      const now = await price(service.code, country.id);
      if (now.price !== q.price || now.count <= 0) return quote(c, service, country, "⚠️ The price or stock changed.\n\n");
      const id = await purchase(c, "/api/orders/numbers", {
        service: service.code,
        country: country.id,
        serviceName: service.name.slice(0, 100),
        countryName: country.name.slice(0, 100),
      });
      if (id) await showOrder(c, id, "✅ Your number is ready.\n");
    },
  );
}
