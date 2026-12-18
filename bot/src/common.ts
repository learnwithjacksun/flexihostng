import { randomBytes } from "node:crypto";
import { Composer, InlineKeyboard, type Context } from "grammy";
import { ApiError, api, type Me } from "./api.js";
import { resetStep, stateOf } from "./session.js";
import { esc, menuButton, naira, show } from "./ui.js";

export async function askEmail(ctx: Context) {
  resetStep(ctx);
  const s = stateOf(ctx);
  s.step = "email";
  const ref = s.ref
    ? `\n\n🎁 Referral code <b>${esc(s.ref)}</b> will be applied if this is a new account.`
    : "\n\nHave a referral code? Send it first, like: <code>ref ABC1234</code>";
  await show(ctx, `👋 <b>Sign in to Flexihost</b>\n\nSend your email address and we'll email you a 5-digit code. It's the same account and wallet as the website.${ref}`);
}

export function mainMenu() {
  return new InlineKeyboard()
    .text("🛒 Buy account", "a:home")
    .text("🚀 Boost", "b:home")
    .row()
    .text("📱 Get number", "n:home")
    .text("💰 Wallet", "w:home")
    .row()
    .text("📦 My orders", "o:list:1")
    .text("🎁 Refer & earn", "r:home")
    .row()
    .text("💬 Support", "support")
    .text("❓ Help", "help");
}

export async function showMenu(ctx: Context) {
  resetStep(ctx);
  const { user } = await api<Me>("/api/auth/me", { user: ctx.from!.id });
  if (!user) return askEmail(ctx);
  await show(ctx, `<b>Flexihost</b>\n${esc(user.email)}\nBalance: <b>${naira(user.balance)}</b>\n\nWhat would you like to do?`, mainMenu());
}

/** Show `text` with a single-use Confirm button. */
export async function confirm(ctx: Context, text: string, run: (ctx: Context) => Promise<unknown>) {
  const s = stateOf(ctx);
  const token = randomBytes(6).toString("hex");
  s.step = undefined;
  s.pending = { token, run, expires: Date.now() + 10 * 60_000 };
  await show(ctx, text, new InlineKeyboard().text("✅ Confirm", `ok:${token}`).text("✖️ Cancel", "menu"));
}

export const confirmations = new Composer();

confirmations.callbackQuery(/^ok:(\w+)$/, async (ctx) => {
  const s = stateOf(ctx);
  const pending = s.pending;
  if (!pending || pending.token !== ctx.match[1] || pending.expires < Date.now()) {
    await ctx.reply("That confirmation has expired. Check 📦 My orders, or start again.", { reply_markup: mainMenu() });
    return;
  }
  s.pending = undefined; // used up before anything runs
  await show(ctx, "⏳ Processing…");
  await pending.run(ctx);
});

/** Place an order. Returns the order id, or undefined after explaining what went wrong. */
export async function purchase(ctx: Context, path: string, body: unknown): Promise<string | undefined> {
  try {
    const { orderId } = await api<{ orderId: string }>(path, { user: ctx.from!.id, body, timeoutMs: 100_000 });
    return orderId;
  } catch (err) {
    if (!(err instanceof ApiError)) throw err;
    if (err.status === 401) await askEmail(ctx);
    else if (err.code === "insufficient_balance") {
      await show(ctx, "💸 Your wallet balance is too low for this order.", new InlineKeyboard().text("➕ Top up", "w:topup").row().text("🏠 Menu", "menu"));
    } else if (err.unknownOutcome) {
      await show(ctx, "⚠️ We couldn't confirm whether your order went through. Check <b>My orders</b> before trying again.", new InlineKeyboard().text("📦 My orders", "o:list:1").row().text("🏠 Menu", "menu"));
    } else await show(ctx, `⚠️ ${esc(err.message)}`, menuButton());
    return undefined;
  }
}
