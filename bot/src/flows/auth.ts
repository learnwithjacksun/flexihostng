import { Composer, InlineKeyboard, type Context } from "grammy";
import { api, type LockedBonus } from "../api.js";
import { askEmail, showMenu } from "../common.js";
import { forget, resetStep, stateOf } from "../session.js";
import { esc, naira, show } from "../ui.js";
import { referralCodeIn } from "./referrals.js";

export const auth = new Composer();

// t.me/<bot>?start=CODE arrives as "/start CODE": keep the code for sign-up.
auth.command("start", async (ctx) => {
  const code = referralCodeIn(typeof ctx.match === "string" ? ctx.match : "");
  if (code) stateOf(ctx).ref = code;
  await showMenu(ctx);
});
auth.command(["menu", "cancel"], showMenu);
auth.callbackQuery("menu", showMenu);
auth.callbackQuery("noop", () => {});
auth.callbackQuery("login", askEmail);

async function help(ctx: Context) {
  resetStep(ctx);
  const kb = new InlineKeyboard().text("💬 Contact support", "support").row().text("🚪 Sign out", "logout").row().text("🏠 Menu", "menu");
  await show(
    ctx,
    "<b>Help</b>\n\n• /menu opens the main menu\n• /support shows how to reach us\n• /cancel stops the current step\n• Your account and wallet are shared with the website\n• Foreign numbers are valid for 20 minutes. If no code arrives in time you're refunded automatically, or cancel earlier for a full refund",
    kb,
  );
}
auth.command("help", help);
auth.callbackQuery("help", help);

auth.callbackQuery("logout", async (ctx) => {
  await api("/api/bot/unlink", { user: ctx.from.id, body: {} });
  forget(ctx.from.id);
  await show(ctx, "You're signed out. Send /start to sign in again.");
});

export async function onEmail(ctx: Context, text: string) {
  // "ref ABC1234" before the email: keep the code and ask for the email again.
  if (!text.includes("@")) {
    const code = /^\s*(my\s+)?ref/i.test(text) ? referralCodeIn(text) : null;
    if (code) {
      stateOf(ctx).ref = code;
      await ctx.reply(`🎁 Referral code <b>${esc(code)}</b> saved. Now send your email address.`, { parse_mode: "HTML" });
      return;
    }
  }
  const email = text.toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    await ctx.reply("That doesn't look like an email address. Try again.");
    return;
  }
  await api("/api/auth/request-otp", { body: { email } });
  const s = stateOf(ctx);
  s.email = email;
  s.step = "code";
  await show(ctx, `📧 We sent a 5-digit code to <b>${esc(email)}</b>. Send it here.`, new InlineKeyboard().text("Use another email", "login"));
}

export async function onCode(ctx: Context, text: string) {
  const s = stateOf(ctx);
  await ctx.deleteMessage().catch(() => {}); // don't leave the code in the chat
  if (!/^\d{5}$/.test(text)) {
    await ctx.reply("Send the 5-digit code from your email, or /cancel.");
    return;
  }
  const linked = await api<{ signupBonusKobo?: number; referralWelcomeKobo?: number; referralLockedBonus?: LockedBonus | null; referral?: string | null }>("/api/bot/link", {
    body: { email: s.email, code: text, telegramId: String(ctx.from!.id), ...(s.ref ? { ref: s.ref } : {}) },
  });
  s.email = undefined;
  s.ref = undefined;
  await ctx.reply("✅ Signed in.");
  const bonus = (linked.signupBonusKobo ?? 0) + (linked.referralWelcomeKobo ?? 0);
  if (bonus) await ctx.reply(`🎉 Welcome! You got <b>${naira(bonus)}</b> in bonuses in your wallet.`, { parse_mode: "HTML" });
  const locked = linked.referralLockedBonus;
  if (locked) {
    await ctx.reply(
      `🔒 <b>${naira(locked.kobo)}</b> bonus waiting for you. It unlocks once you ${locked.basis === "spend" ? "spend" : "deposit"} ${naira(locked.targetKobo)}. Check progress in 💰 Wallet.`,
      { parse_mode: "HTML" },
    );
  }
  if (linked.referral === "existing_account") await ctx.reply("ℹ️ Referral codes only apply to new accounts.");
  else if (linked.referral === "invalid") await ctx.reply("ℹ️ That referral code wasn't found, but your account is ready.");
  await showMenu(ctx);
}
