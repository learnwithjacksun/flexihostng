import { GrammyError, InlineKeyboard, type Context } from "grammy";

export const naira = (kobo: number) =>
  `₦${(kobo / 100).toLocaleString("en-NG", { minimumFractionDigits: kobo % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

export const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const clip = (s: string, n = 60) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

export const flag = (iso?: string | null) =>
  iso && /^[A-Z]{2}$/.test(iso) ? String.fromCodePoint(...[...iso].map((c) => 127397 + c.charCodeAt(0))) : "🌐";

const PLATFORMS: [key: string, label: string, emoji: string, re: RegExp][] = [
  ["instagram", "Instagram", "📸", /instagram|\binsta\b/i],
  ["tiktok", "TikTok", "🎵", /tik\s?tok/i],
  ["facebook", "Facebook", "📘", /facebook|\bfb\b/i],
  ["youtube", "YouTube", "▶️", /youtube|\byt\b/i],
  ["x", "X (Twitter)", "✖️", /twitter|tweet|\bx\b/i],
  ["telegram", "Telegram", "✈️", /telegram/i],
  ["whatsapp", "WhatsApp", "💬", /whats\s?app/i],
  ["snapchat", "Snapchat", "👻", /snapchat/i],
  ["threads", "Threads", "🧵", /threads/i],
  ["spotify", "Spotify", "🎧", /spotify/i],
  ["google", "Google", "🔎", /google|gmail/i],
  ["discord", "Discord", "🎮", /discord/i],
];

export function platformOf(text: string) {
  const hit = PLATFORMS.find(([, , , re]) => re.test(text));
  return hit ? { key: hit[0], label: hit[1], emoji: hit[2] } : { key: "other", label: "Other", emoji: "🌐" };
}

export const menuButton = () => new InlineKeyboard().text("🏠 Menu", "menu");

/** Edit the tapped message in place, or send a new one for typed input. */
export async function show(ctx: Context, text: string, keyboard?: InlineKeyboard) {
  const extra = { parse_mode: "HTML" as const, reply_markup: keyboard, link_preview_options: { is_disabled: true } };
  if (ctx.callbackQuery?.message) {
    try {
      await ctx.editMessageText(text, extra);
      return;
    } catch (err) {
      if (!(err instanceof GrammyError)) throw err;
      if (err.description.includes("message is not modified")) return;
    }
  }
  await ctx.reply(text, extra);
}

/** Add buttons in rows of `perRow`. */
export function grid(kb: InlineKeyboard, buttons: [label: string, data: string][], perRow = 2) {
  buttons.forEach(([label, data], i) => {
    kb.text(label, data);
    if ((i + 1) % perRow === 0) kb.row();
  });
  if (buttons.length % perRow) kb.row();
  return kb;
}

export function pager(kb: InlineKeyboard, page: number, pages: number, data: (p: number) => string) {
  if (pages <= 1) return kb;
  if (page > 1) kb.text("‹ Prev", data(page - 1));
  kb.text(`${page}/${pages}`, "noop");
  if (page < pages) kb.text("Next ›", data(page + 1));
  return kb.row();
}
