/** Support and community channels set by the admin. Safe for the browser: no database code here. */

export const CHANNEL_TYPES = ["whatsapp", "telegram", "email", "phone", "instagram", "x", "facebook", "tiktok", "website"] as const;
export type ChannelType = (typeof CHANNEL_TYPES)[number];

export const MAX_CHANNELS = 15;

export const CHANNEL_INFO: Record<ChannelType, { name: string; placeholder: string }> = {
  whatsapp: { name: "WhatsApp", placeholder: "08012345678 or https://wa.me/…" },
  telegram: { name: "Telegram", placeholder: "@flexihost or https://t.me/…" },
  email: { name: "Email", placeholder: "support@example.com" },
  phone: { name: "Phone", placeholder: "08012345678" },
  instagram: { name: "Instagram", placeholder: "@flexihost" },
  x: { name: "X (Twitter)", placeholder: "@flexihost" },
  facebook: { name: "Facebook", placeholder: "flexihost or https://facebook.com/…" },
  tiktok: { name: "TikTok", placeholder: "@flexihost" },
  website: { name: "Website", placeholder: "https://…" },
};

/** As stored. `enabled: false` keeps it in the admin list but hides it everywhere else. */
export type Channel = { id: string; type: ChannelType; label: string; value: string; note: string; enabled: boolean };

/** As shown on the site and in the bots: enabled, with a working link. */
export type PublicChannel = { id: string; type: ChannelType; label: string; value: string; note: string; href: string };

export type BotLinks = { telegram: string | null; whatsapp: string | null };
export type SiteLinks = { channels: PublicChannel[]; bots: BotLinks };

/** An http(s) URL, or null. Nothing else (javascript:, data:…) ever becomes a link. */
export function httpUrl(value: string): string | null {
  const v = value.trim();
  if (!/^https?:\/\//i.test(v)) return null;
  try {
    const u = new URL(v);
    return (u.protocol === "https:" || u.protocol === "http:") && u.hostname.includes(".") ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Digits of a phone number in international form: 0703… becomes 234703…. Null if it isn't a plausible number. */
function intlDigits(value: string): string | null {
  const v = value.trim();
  if (!/^\+?[\d\s()-]+$/.test(v)) return null;
  let d = v.replace(/\D/g, "");
  if (!v.startsWith("+") && d.length === 11 && d.startsWith("0")) d = `234${d.slice(1)}`;
  return d.length >= 8 && d.length <= 15 ? d : null;
}

const handle = (value: string, re: RegExp) => {
  const h = value.trim().replace(/^@/, "");
  return re.test(h) ? h : null;
};

/** Turn what the admin typed into a link, or null if it isn't valid for that type. */
export function channelHref(type: ChannelType, value: string): string | null {
  const v = value.trim();
  if (!v || v.length > 200) return null;
  switch (type) {
    case "email":
      return /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(v) ? `mailto:${v}` : null;
    case "phone": {
      const d = intlDigits(v);
      return d ? `tel:+${d}` : null;
    }
    case "website":
      return httpUrl(v);
  }
  // Social types: a full link is used as it is; otherwise a number or a handle.
  const url = httpUrl(v);
  if (url) return url;
  switch (type) {
    case "whatsapp": {
      const d = intlDigits(v);
      return d ? `https://wa.me/${d}` : null;
    }
    case "telegram": {
      const h = handle(v, /^[A-Za-z][A-Za-z0-9_]{3,31}$/);
      return h ? `https://t.me/${h}` : null;
    }
    case "instagram": {
      const h = handle(v, /^[A-Za-z0-9._]{1,30}$/);
      return h ? `https://instagram.com/${h}` : null;
    }
    case "x": {
      const h = handle(v, /^[A-Za-z0-9_]{1,15}$/);
      return h ? `https://x.com/${h}` : null;
    }
    case "facebook": {
      const h = handle(v, /^[A-Za-z0-9.]{5,50}$/);
      return h ? `https://facebook.com/${h}` : null;
    }
    case "tiktok": {
      const h = handle(v, /^[A-Za-z0-9._]{2,24}$/);
      return h ? `https://www.tiktok.com/@${h}` : null;
    }
  }
}

/** Short text for chats: the address for email and phone, the link without https:// for the rest. */
export function channelDisplay(c: Pick<PublicChannel, "type" | "value" | "href">): string {
  if (c.type === "email" || c.type === "phone") return c.value.trim();
  return c.href.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

/** A bot link: https only, or null. */
export function botHref(value: string | null | undefined): string | null {
  const url = httpUrl(value ?? "");
  return url?.startsWith("https://") ? url.replace(/\/+$/, "") : null;
}
