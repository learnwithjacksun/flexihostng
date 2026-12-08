import { safeEqual } from "@/lib/auth";

/** True when the request carries the shared secret of our Telegram bot. */
export function isBotRequest(h: Headers) {
  const secret = process.env.BOT_API_SECRET;
  const key = h.get("x-bot-key");
  return !!secret && secret.length >= 32 && !!key && safeEqual(key, secret);
}

/** The Telegram user the bot is acting for, only if the bot key is valid. */
export function botTelegramId(h: Headers) {
  const id = h.get("x-telegram-id");
  return isBotRequest(h) && id && /^\d{1,20}$/.test(id) ? id : null;
}
