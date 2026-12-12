import { safeEqual } from "@/lib/auth";

/**
 * Our chat bots. Each has its own key, and a key can only act for users of its own app:
 * a leaked WhatsApp key can't act as a Telegram user, and either key can be revoked alone.
 */
export const CHANNELS = {
  telegram: {
    secretEnv: "BOT_API_SECRET",
    idHeader: "x-telegram-id",
    idField: "telegramId",
    notifiedField: "botNotifiedAt",
    source: "bot",
    idRe: /^\d{1,20}$/,
  },
  whatsapp: {
    secretEnv: "WHATSAPP_BOT_SECRET",
    idHeader: "x-whatsapp-id",
    idField: "whatsappId",
    notifiedField: "waNotifiedAt",
    source: "whatsapp",
    idRe: /^\d{5,20}@(c\.us|lid)$/,
  },
} as const;

export type Channel = keyof typeof CHANNELS;

/** Which bot sent the request, from the key in `x-bot-key`, or null. */
export function botChannel(h: Headers): Channel | null {
  const key = h.get("x-bot-key");
  if (!key) return null;
  for (const channel of Object.keys(CHANNELS) as Channel[]) {
    const secret = process.env[CHANNELS[channel].secretEnv];
    if (secret && secret.length >= 32 && safeEqual(key, secret)) return channel;
  }
  return null;
}

/** True when the request carries the key of one of our bots. */
export function isBotRequest(h: Headers) {
  return botChannel(h) !== null;
}

/** The chat user a bot is acting for: only with that bot's own key and id header. */
export function botUser(h: Headers) {
  const channel = botChannel(h);
  if (!channel) return null;
  const { idHeader, idField, idRe } = CHANNELS[channel];
  const id = h.get(idHeader);
  return id && idRe.test(id) ? { channel, field: idField, id } : null;
}
