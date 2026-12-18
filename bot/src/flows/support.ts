import { Composer, InlineKeyboard, type Context } from "grammy";
import { cached, type Support } from "../api.js";
import { config } from "../config.js";
import { resetStep } from "../session.js";
import { esc, show } from "../ui.js";

const EMOJI: Record<string, string> = {
  whatsapp: "💬",
  telegram: "✈️",
  email: "📧",
  phone: "📞",
  instagram: "📸",
  x: "🐦",
  facebook: "📘",
  tiktok: "🎵",
  website: "🌐",
};

/** The support channels set in Admin → Settings, cached for 5 minutes. Falls back to SUPPORT_URL. */
export async function supportChannels(): Promise<Support["channels"]> {
  try {
    const { channels } = await cached<Support>("/api/support", 5 * 60_000);
    if (channels.length) return channels;
  } catch {
    // The website is unreachable: use the bot's own setting below.
  }
  return /^https?:\/\//.test(config.supportUrl)
    ? [{ id: "env", type: "website", label: "Contact support", value: config.supportUrl, note: "", href: config.supportUrl }]
    : [];
}

const display = (c: Support["channels"][number]) =>
  c.type === "email" || c.type === "phone" ? c.value : c.href.replace(/^https?:\/\//, "").replace(/\/$/, "");

export const support = new Composer();

async function showSupport(ctx: Context) {
  resetStep(ctx);
  const channels = await supportChannels();
  const kb = new InlineKeyboard();
  // Telegram buttons can only open http(s) links: email and phone are listed in the text.
  for (const c of channels) if (/^https?:\/\//.test(c.href)) kb.url(`${EMOJI[c.type] ?? "🔗"} ${c.label}`, c.href).row();
  kb.text("🏠 Menu", "menu");
  const lines = channels.map((c) => `${EMOJI[c.type] ?? "🔗"} <b>${esc(c.label)}</b>: ${esc(display(c))}${c.note ? `\n    <i>${esc(c.note)}</i>` : ""}`);
  await show(
    ctx,
    `💬 <b>Support</b>\n\n${lines.length ? `Reach us here:\n\n${lines.join("\n")}` : "Support channels aren't set up yet. Please try again later."}\n\nIf it's about an order, include its reference from 📦 My orders.`,
    kb,
  );
}

support.command("support", showSupport);
support.callbackQuery("support", showSupport);
