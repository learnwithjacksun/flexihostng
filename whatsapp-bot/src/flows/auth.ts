import { api, type LockedBonus } from "../api.js";
import { askEmail, showMenu } from "../common.js";
import { bold, naira } from "../format.js";
import { choices, say, send } from "../router.js";
import { forget, stateOf } from "../session.js";

export async function help(chat: string) {
  stateOf(chat).pending = undefined;
  const c = choices([["🚪 Sign out", () => logout(chat)]]);
  await say(
    chat,
    "*Help*\n\n" +
      "• Send *menu* any time for the main menu, *0* to go back, *cancel* to stop the current step\n" +
      "• Send *orders* to see your orders, *support* to reach us\n" +
      "• Your account and wallet are shared with the website\n" +
      "• Foreign numbers are valid for 20 minutes. If no code arrives in time you're refunded automatically, or cancel earlier for a full refund" +
      `\n\n${c.text}\n0. Menu`,
    { options: c.options },
  );
}

async function logout(chat: string) {
  await api("/api/bot/unlink", { user: chat, body: {} });
  forget(chat);
  await send(chat, "You're signed out. Send any message to sign in again.");
}

export async function onEmail(chat: string, text: string) {
  const email = text.toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    await send(chat, "That doesn't look like an email address. Try again.");
    return;
  }
  await api("/api/auth/request-otp", { body: { email } });
  stateOf(chat).email = email;
  const c = choices([["Use another email", () => askEmail(chat)]]);
  await say(chat, `📧 We sent a 5-digit code to ${bold(email)}. Send it here.\n\n${c.text}`, {
    options: c.options,
    back: () => askEmail(chat),
    onText: (code) => onCode(chat, code),
  });
}

async function onCode(chat: string, text: string) {
  const s = stateOf(chat);
  if (!/^\d{5}$/.test(text)) {
    await send(chat, "Send the 5-digit code from your email, or *cancel*.");
    return;
  }
  if (!s.email) return askEmail(chat);
  const linked = await api<{ signupBonusKobo?: number; referralWelcomeKobo?: number; referralLockedBonus?: LockedBonus | null; referral?: string | null }>("/api/bot/link", {
    body: { email: s.email, code: text, whatsappId: chat, ...(s.ref ? { ref: s.ref } : {}) },
  });
  s.email = undefined;
  s.ref = undefined;
  await send(chat, "✅ Signed in. For your safety, delete the message with your code.");
  const bonus = (linked.signupBonusKobo ?? 0) + (linked.referralWelcomeKobo ?? 0);
  if (bonus) await send(chat, `🎉 Welcome! You got *${naira(bonus)}* in bonuses in your wallet.`);
  const locked = linked.referralLockedBonus;
  if (locked) {
    await send(
      chat,
      `🔒 *${naira(locked.kobo)}* bonus waiting for you. It unlocks once you ${locked.basis === "spend" ? "spend" : "deposit"} ${naira(locked.targetKobo)}. Check progress in *Wallet*.`,
    );
  }
  if (linked.referral === "existing_account") await send(chat, "ℹ️ Referral codes only apply to new accounts.");
  else if (linked.referral === "invalid") await send(chat, "ℹ️ That referral code wasn't found, but your account is ready.");
  await showMenu(chat);
}
