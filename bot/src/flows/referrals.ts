import { Composer, InlineKeyboard, type Context } from "grammy";
import { api } from "../api.js";
import { resetStep } from "../session.js";
import { esc, naira, show } from "../ui.js";

type Referrals = {
  enabled: boolean;
  code: string;
  links: { web: string; telegram: string | null; whatsapp: string | null };
  rules: { referrer: string; referee: string | null };
  stats: { invited: number; paid: number; earnedKobo: number };
};

/** "ref ABC1234", "referral code: ABC1234" or just a /start payload: the code, or null. */
export function referralCodeIn(text: string | undefined | null): string | null {
  if (!text) return null;
  const m = /^\s*(?:(?:my\s+)?ref(?:erral)?(?:\s+code)?(?:\s+is)?(?:\s*[:-]\s*|\s+))?([A-Za-z0-9]{5,12})\s*$/i.exec(text);
  if (!m) return null;
  // A bare word like "reference" isn't a code: it must look like one, or the message must say "code".
  const c = m[1];
  return /\d/.test(c) || c === c.toUpperCase() || /\bcode\b/i.test(text) ? c.toUpperCase() : null;
}

export const referrals = new Composer();

async function showReferrals(ctx: Context) {
  resetStep(ctx);
  const r = await api<Referrals>("/api/referrals", { user: ctx.from!.id });
  const lines = [
    "🎁 <b>Refer &amp; earn</b>",
    "",
    r.enabled ? esc([r.rules.referrer, r.rules.referee].filter(Boolean).join(" ")) : "Referral rewards are paused right now.",
    "",
    `Your code: <code>${esc(r.code)}</code>`,
    "",
    "Share a link:",
    `• Website: ${esc(r.links.web)}`,
    ...(r.links.telegram ? [`• Telegram: ${esc(r.links.telegram)}`] : []),
    ...(r.links.whatsapp ? [`• WhatsApp: ${esc(r.links.whatsapp)}`] : []),
    "",
    `Invited: <b>${r.stats.invited}</b> · Rewarded: <b>${r.stats.paid}</b> · Earned: <b>${naira(r.stats.earnedKobo)}</b>`,
  ];
  await show(ctx, lines.join("\n"), new InlineKeyboard().text("🏠 Menu", "menu"));
}

referrals.command("refer", showReferrals);
referrals.callbackQuery("r:home", showReferrals);
