import { api } from "../api.js";
import { bold, mono, naira, plain } from "../format.js";
import { say } from "../router.js";
import { stateOf } from "../session.js";

type Referrals = {
  enabled: boolean;
  code: string;
  links: { web: string; telegram: string | null; whatsapp: string | null };
  rules: { referrer: string; referee: string | null };
  stats: { invited: number; paid: number; earnedKobo: number };
};

/**
 * A referral code in a message like "Hi! My referral code is ABC1234" (the pre-filled wa.me link)
 * or "ref ABC1234". Links and email addresses never count, so a pasted boost link isn't mistaken for one.
 */
export function referralCodeIn(text: string): string | null {
  if (/[/@]/.test(text)) return null;
  const m = /\bref(?:erral)?(?:\s+code)?(?:\s+is)?(?:\s*[:-]\s*|\s+)([A-Za-z0-9]{5,12})\b/i.exec(text);
  if (!m) return null;
  // "referral please" isn't a code: it must look like one, or the message must say "code".
  const c = m[1];
  return /\d/.test(c) || c === c.toUpperCase() || /\bcode\b/i.test(text) ? c.toUpperCase() : null;
}

export async function showReferrals(chat: string) {
  stateOf(chat).pending = undefined;
  const r = await api<Referrals>("/api/referrals", { user: chat });
  const lines = [
    `🎁 ${bold("Refer & earn")}`,
    "",
    r.enabled ? plain([r.rules.referrer, r.rules.referee].filter(Boolean).join(" ")) : "Referral rewards are paused right now.",
    "",
    `Your code: ${mono(r.code)}`,
    "",
    "Share a link:",
    `• Website: ${r.links.web}`,
    ...(r.links.whatsapp ? [`• WhatsApp: ${r.links.whatsapp}`] : []),
    ...(r.links.telegram ? [`• Telegram: ${r.links.telegram}`] : []),
    "",
    `Invited: ${bold(String(r.stats.invited))} · Rewarded: ${bold(String(r.stats.paid))} · Earned: ${bold(naira(r.stats.earnedKobo))}`,
    "",
    "0. Menu",
  ];
  await say(chat, lines.join("\n"), {});
}
