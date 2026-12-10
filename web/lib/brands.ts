import {
  siInstagram, siTiktok, siX, siFacebook, siYoutube, siTelegram, siWhatsapp, siSnapchat,
  siSpotify, siDiscord, siTwitch, siPinterest, siReddit, siThreads, siGoogle, siApple,
  siNetflix, siUber, siTinder, siPaypal, siSteam, siVk, siWechat, siLine, siViber, siSignal,
  siGithub, siTumblr, siQuora, siSoundcloud, siBinance, siShopee, siCashapp, siDropbox,
  siEbay, siAirbnb, siBluesky, siMastodon, siGmail, siKick,
} from "simple-icons";

export type Brand = { key: string; label: string; hex: string; path: string };

type Def = [icon: { title: string; hex: string; path: string }, keywords: string[], key: string];

// Order matters: first match wins. Keep specific keywords before generic ones.
const DEFS: Def[] = [
  [siInstagram, ["instagram", "insta"], "instagram"],
  [siTiktok, ["tiktok", "tik tok"], "tiktok"],
  [siThreads, ["threads"], "threads"],
  [siFacebook, ["facebook", "fb "], "facebook"],
  [siX, ["twitter", "x.com", "x (", "x/", "tweet"], "x"],
  [siYoutube, ["youtube", "yt "], "youtube"],
  [siTelegram, ["telegram"], "telegram"],
  [siWhatsapp, ["whatsapp"], "whatsapp"],
  [siSnapchat, ["snapchat", "snap "], "snapchat"],
  [siSpotify, ["spotify"], "spotify"],
  [siDiscord, ["discord"], "discord"],
  [siTwitch, ["twitch"], "twitch"],
  [siPinterest, ["pinterest"], "pinterest"],
  [siReddit, ["reddit"], "reddit"],
  [siGmail, ["gmail"], "gmail"],
  [siGoogle, ["google"], "google"],
  [siApple, ["apple", "icloud"], "apple"],
  [siNetflix, ["netflix"], "netflix"],
  [siUber, ["uber"], "uber"],
  [siTinder, ["tinder"], "tinder"],
  [siPaypal, ["paypal"], "paypal"],
  [siCashapp, ["cash app", "cashapp"], "cashapp"],
  [siSteam, ["steam"], "steam"],
  [siVk, ["vkontakte", "vk "], "vk"],
  [siWechat, ["wechat"], "wechat"],
  [siLine, ["line "], "line"],
  [siViber, ["viber"], "viber"],
  [siSignal, ["signal"], "signal"],
  [siGithub, ["github"], "github"],
  [siTumblr, ["tumblr"], "tumblr"],
  [siQuora, ["quora"], "quora"],
  [siSoundcloud, ["soundcloud"], "soundcloud"],
  [siBinance, ["binance"], "binance"],
  [siShopee, ["shopee"], "shopee"],
  [siDropbox, ["dropbox"], "dropbox"],
  [siEbay, ["ebay"], "ebay"],
  [siAirbnb, ["airbnb"], "airbnb"],
  [siBluesky, ["bluesky"], "bluesky"],
  [siMastodon, ["mastodon"], "mastodon"],
  [siKick, ["kick"], "kick"],
];

const BRANDS: Brand[] = DEFS.map(([i, , key]) => ({ key, label: i.title === "X" ? "X (Twitter)" : i.title, hex: `#${i.hex}`, path: i.path }));
const BY_KEY = new Map(BRANDS.map((b) => [b.key, b]));

/** Find a brand from free text ("Instagram Followers [HQ]"). Returns undefined if none matches. */
export function detectBrand(text: string): Brand | undefined {
  const t = ` ${text.toLowerCase()} `;
  for (const [, kws, key] of DEFS) {
    if (kws.some((k) => (k.includes(" ") || k.length <= 3 ? t.includes(` ${k.trim()}`) || t.includes(k) : t.includes(k)))) {
      return BY_KEY.get(key);
    }
  }
  return undefined;
}

/** Look up a brand by its key ("whatsapp", "instagram", "x"…). */
export function brandByKey(key: string): Brand | undefined {
  return BY_KEY.get(key);
}

/** Perceived luminance 0..1 of a hex colour. */
export function luminance(hex: string) {
  const n = parseInt(hex.replace("#", ""), 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
}

/** Popular verification services, shown first in the numbers picker. */
export const POPULAR_SERVICES = ["whatsapp", "telegram", "instagram", "tiktok", "google", "facebook", "x", "discord", "snapchat", "uber"];
