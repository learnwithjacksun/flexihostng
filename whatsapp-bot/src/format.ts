// naira, flag, clip and platformOf are copied from bot/src/ui.ts.

export const naira = (kobo: number) =>
  `₦${(kobo / 100).toLocaleString("en-NG", { minimumFractionDigits: kobo % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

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

/**
 * Text from the website or the user, made safe to put inside WhatsApp formatting:
 * the formatting characters are replaced with look-alikes so a name can't turn the rest bold.
 */
export const plain = (s: unknown) =>
  String(s ?? "")
    .replace(/\*/g, "∗")
    .replace(/_/g, "‗")
    .replace(/~/g, "∼")
    .replace(/`/g, "ʹ");

export const bold = (s: unknown) => `*${plain(s)}*`;
export const italic = (s: unknown) => `_${plain(s)}_`;
/** Monospace, easy to copy. Only for short values: numbers, codes, references. */
export const mono = (s: unknown) => "```" + String(s ?? "").replace(/`/g, "") + "```";

/** "1. label" lines, numbered from `start`. */
export const numbered = (labels: string[], start = 1) => labels.map((l, i) => `${start + i}. ${l}`).join("\n");

export const HINT = "Reply with a number. Send *menu* any time.";
