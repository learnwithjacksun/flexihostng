import { api, cached } from "../api.js";
import { confirm, purchase } from "../common.js";
import { bold, clip, flag, naira, plain, platformOf } from "../format.js";
import { choices, say, send } from "../router.js";
import { stateOf, type Action } from "../session.js";
import { showOrder } from "./orders.js";

type Options = { services: { code: string; name: string }[]; countries: { id: string; name: string; iso: string | null }[] };
type Service = Options["services"][number];
type Country = Options["countries"][number];

const options = () => cached<Options>("/api/numbers/options", 5 * 60_000);

// Same lists as bot/src/flows/numbers.ts.
const POPULAR_SERVICES = ["whatsapp", "telegram", "instagram", "tiktok", "google", "facebook", "x", "discord"];
const POPULAR_COUNTRIES = ["US", "GB", "NG", "IN", "CA", "DE", "ZA", "GH"];
const MAX_RESULTS = 9;

const serviceItems = (chat: string, list: Service[]): [string, Action][] =>
  list.map((s) => [clip(`${platformOf(s.name).emoji} ${plain(s.name)}`, 40), () => pickService(chat, s)]);

const countryItems = (chat: string, service: Service, list: Country[]): [string, Action][] =>
  list.map((c) => [clip(`${flag(c.iso)} ${plain(c.name)}`, 40), () => quote(chat, service, c)]);

export async function home(chat: string) {
  stateOf(chat).pending = undefined;
  const { services } = await options();
  const popular = POPULAR_SERVICES.flatMap((k) => services.find((s) => platformOf(s.name).key === k) ?? []);
  const c = choices(serviceItems(chat, popular.length ? popular : services.slice(0, 8)));
  await say(chat, `📱 *Virtual numbers*\n\nPick a service, or *type its name* to search.\n\n${c.text}\n0. Menu`, {
    options: c.options,
    onText: (text) => searchServices(chat, text),
  });
}

async function searchServices(chat: string, text: string) {
  const q = text.toLowerCase();
  const found = (await options()).services.filter((s) => s.name.toLowerCase().includes(q)).slice(0, MAX_RESULTS);
  if (!found.length) {
    await send(chat, `No service matches “${plain(text)}”. Type another name, or *0* to go back.`);
    return;
  }
  const c = choices(serviceItems(chat, found));
  await say(chat, `Services matching “${plain(text)}”:\n\n${c.text}\n0. ‹ Back\n\nOr type another name.`, {
    options: c.options,
    back: () => home(chat),
    onText: (t) => searchServices(chat, t),
  });
}

async function pickService(chat: string, service: Service) {
  const { countries } = await options();
  const popular = POPULAR_COUNTRIES.flatMap((iso) => countries.find((c) => c.iso === iso) ?? []);
  const c = choices(countryItems(chat, service, popular.length ? popular : countries.slice(0, 8)));
  await say(chat, `📱 ${bold(service.name)}\n\nPick a country, or *type its name* to search.\n\n${c.text}\n0. ‹ Back`, {
    options: c.options,
    back: () => home(chat),
    onText: (text) => searchCountries(chat, service, text),
  });
}

async function searchCountries(chat: string, service: Service, text: string) {
  const q = text.toLowerCase();
  const found = (await options()).countries.filter((c) => c.name.toLowerCase().includes(q)).slice(0, MAX_RESULTS);
  if (!found.length) {
    await send(chat, `No country matches “${plain(text)}”. Type another name, or *0* to go back.`);
    return;
  }
  const c = choices(countryItems(chat, service, found));
  await say(chat, `Countries matching “${plain(text)}”:\n\n${c.text}\n0. ‹ Back\n\nOr type another name.`, {
    options: c.options,
    back: () => pickService(chat, service),
    onText: (t) => searchCountries(chat, service, t),
  });
}

const price = (service: string, country: string) =>
  api<{ price: number; count: number }>(`/api/numbers/price?service=${encodeURIComponent(service)}&country=${encodeURIComponent(country)}`);

async function quote(chat: string, service: Service, country: Country, note = ""): Promise<void> {
  const q = await price(service.code, country.id);
  if (q.count <= 0) {
    const c = choices([["‹ Other country", () => pickService(chat, service)]]);
    await say(chat, `${flag(country.iso)} No ${plain(service.name)} numbers in ${plain(country.name)} right now.\n\n${c.text}\n0. Menu`, {
      options: c.options,
    });
    return;
  }
  await confirm(
    chat,
    `${note}📱 ${bold(service.name)}\n${flag(country.iso)} ${plain(country.name)}\nAvailable: ${q.count.toLocaleString()}\nPrice: ${bold(naira(q.price))}`,
    async () => {
      const now = await price(service.code, country.id);
      if (now.price !== q.price || now.count <= 0) return quote(chat, service, country, "⚠️ The price or stock changed.\n\n");
      const id = await purchase(chat, "/api/orders/numbers", {
        service: service.code,
        country: country.id,
        serviceName: service.name.slice(0, 100),
        countryName: country.name.slice(0, 100),
      });
      if (id) await showOrder(chat, id, "✅ Your number is ready.\n");
    },
    () => pickService(chat, service),
  );
}
