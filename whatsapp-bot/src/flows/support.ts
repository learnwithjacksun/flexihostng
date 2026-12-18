import { cached, type Support } from "../api.js";
import { config } from "../config.js";
import { bold, italic, plain } from "../format.js";
import { say } from "../router.js";
import { stateOf } from "../session.js";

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

/** Email and phone as typed; everything else as its link (WhatsApp makes these tappable). */
const display = (c: Support["channels"][number]) => (c.type === "email" || c.type === "phone" ? c.value : c.href);

export async function showSupport(chat: string) {
  stateOf(chat).pending = undefined;
  const channels = await supportChannels();
  const lines = channels.map((c) => `${EMOJI[c.type] ?? "🔗"} ${bold(c.label)}: ${display(c)}${c.note ? `\n    ${italic(c.note)}` : ""}`);
  await say(
    chat,
    `💬 ${bold("Support")}\n\n` +
      (lines.length ? `Reach us here:\n\n${lines.join("\n")}` : plain("Support channels aren't set up yet. Please try again later.")) +
      `\n\nIf it's about an order, include its reference from ${bold("My orders")}.\n\n0. Menu`,
    {},
  );
}
