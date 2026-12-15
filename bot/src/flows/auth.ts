import { Composer, InlineKeyboard, type Context } from "grammy";
import { api } from "../api.js";
import { askEmail, showMenu } from "../common.js";
import { config } from "../config.js";
import { forget, resetStep, stateOf } from "../session.js";
import { esc, naira, show } from "../ui.js";

export const auth = new Composer();

auth.command(["start", "menu", "cancel"], showMenu);
auth.callbackQuery("menu", showMenu);
auth.callbackQuery("noop", () => {});
auth.callbackQuery("login", askEmail);

async function help(ctx: Context) {
  resetStep(ctx);
  const kb = new InlineKeyboard();
  if (/^https?:\/\//.test(config.supportUrl)) kb.url("💬 Contact support", config.supportUrl).row();
  kb.text("🚪 Sign out", "logout").row().text("🏠 Menu", "menu");
  await show(
    ctx,
    "<b>Help</b>\n\n• /menu opens the main menu\n• /cancel stops the current step\n• Your account and wallet are shared with the website\n• Foreign numbers are valid for 20 minutes. If no code arrives in time you're refunded automatically, or cancel earlier for a full refund",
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
  const linked = await api<{ signupBonusKobo?: number }>("/api/bot/link", { body: { email: s.email, code: text, telegramId: String(ctx.from!.id) } });
  s.email = undefined;
  await ctx.reply("✅ Signed in.");
  if (linked.signupBonusKobo) await ctx.reply(`🎉 Welcome! You got a <b>${naira(linked.signupBonusKobo)}</b> sign-up bonus in your wallet.`, { parse_mode: "HTML" });
  await showMenu(ctx);
}
