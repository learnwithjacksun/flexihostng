import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import { connectDB } from "@/lib/mongodb";
import { CHANNEL_TYPES, botHref, channelHref, type Channel, type ChannelType, type SiteLinks } from "@/lib/channels";
import { Setting } from "@/models/setting";

/** What the admin saved (Setting key "siteLinks"). Bot links are stored as typed; "" hides that bot. */
export type StoredSiteLinks = { channels: Channel[]; bots: { telegram: string; whatsapp: string } };

const KEY = "siteLinks";
const TAG = "site-links";

/** Until the admin saves for the first time, the links come from the env vars used before. */
export function envDefaults(): StoredSiteLinks {
  const channels: Channel[] = [];
  const wa = process.env.NEXT_PUBLIC_WHATSAPP_URL?.trim();
  const tg = process.env.NEXT_PUBLIC_TELEGRAM_CHANNEL_URL?.trim();
  if (wa) channels.push({ id: "whatsapp", type: "whatsapp", label: "Chat on WhatsApp", value: wa, note: "Fastest for quick questions", enabled: true });
  if (tg) channels.push({ id: "telegram", type: "telegram", label: "Join our Telegram channel", value: tg, note: "Updates, new services and offers", enabled: true });
  return {
    channels,
    bots: {
      telegram: process.env.NEXT_PUBLIC_TELEGRAM_BOT_URL?.trim() ?? "",
      whatsapp: process.env.NEXT_PUBLIC_WHATSAPP_BOT_URL?.trim() ?? "",
    },
  };
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Clean whatever is stored, so a bad row can never break a page. */
function sanitize(raw: unknown): StoredSiteLinks {
  const v = (raw ?? {}) as Partial<StoredSiteLinks>;
  const channels = (Array.isArray(v.channels) ? v.channels : [])
    .filter((c): c is Channel => !!c && CHANNEL_TYPES.includes((c as Channel).type as ChannelType))
    .map((c, i) => ({
      id: str(c.id, 40) || `c${i}`,
      type: c.type,
      label: str(c.label, 40),
      value: str(c.value, 200),
      note: str(c.note, 80),
      enabled: c.enabled !== false,
    }));
  return { channels, bots: { telegram: str(v.bots?.telegram, 200), whatsapp: str(v.bots?.whatsapp, 200) } };
}

/** The admin's list, including hidden channels. Not cached. */
export async function getSiteLinksForAdmin(): Promise<StoredSiteLinks & { saved: boolean }> {
  await connectDB();
  const row = await Setting.findOne({ key: KEY }).lean();
  return row ? { ...sanitize(row.value), saved: true } : { ...envDefaults(), saved: false };
}

export async function setSiteLinks(value: StoredSiteLinks) {
  await connectDB();
  await Setting.updateOne({ key: KEY }, { $set: { value: sanitize(value) } }, { upsert: true });
  // Pages and the bots' API pick up the change on their next request.
  revalidateTag(TAG, { expire: 0 });
}

/** Only what visitors and the bots should see: enabled channels with a working link. */
export function toPublic(v: StoredSiteLinks): SiteLinks {
  return {
    channels: v.channels.flatMap((c) => {
      const href = c.enabled ? channelHref(c.type, c.value) : null;
      return href ? [{ id: c.id, type: c.type, label: c.label, value: c.value, note: c.note, href }] : [];
    }),
    bots: { telegram: botHref(v.bots.telegram), whatsapp: botHref(v.bots.whatsapp) },
  };
}

const withTimeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms))]);

/** Support channels and bot links for the site and the bots. Cached; saving in the admin refreshes it. */
export async function getSiteLinks(): Promise<SiteLinks> {
  "use cache";
  cacheTag(TAG);
  try {
    const stored = await withTimeout(
      (async () => {
        await connectDB();
        const row = await Setting.findOne({ key: KEY }).lean();
        return row ? sanitize(row.value) : envDefaults();
      })(),
      8_000,
    );
    cacheLife("hours");
    return toPublic(stored);
  } catch (err) {
    // No database (e.g. while building): show the env links and try again soon.
    console.error("[site-links] falling back to env links:", err instanceof Error ? err.message : err);
    cacheLife({ stale: 300, revalidate: 60, expire: 600 });
    return toPublic(envDefaults());
  }
}
