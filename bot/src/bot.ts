import { Bot, type Context } from "grammy";
import { ApiError } from "./api.js";
import { askEmail, confirmations } from "./common.js";
import { config } from "./config.js";
import { accounts, onAccountQty, onAccountSearch } from "./flows/accounts.js";
import { auth, onCode, onEmail } from "./flows/auth.js";
import { boost, onBoostLink, onBoostQty, onBoostSearch } from "./flows/boost.js";
import { numbers, onNumberCountry, onNumberService } from "./flows/numbers.js";
import { orders } from "./flows/orders.js";
import { referrals } from "./flows/referrals.js";
import { support } from "./flows/support.js";
import { onAmount, onPhone, wallet } from "./flows/wallet.js";
import { stateOf, type Step } from "./session.js";
import { esc, menuButton } from "./ui.js";

export const bot = new Bot(config.token);

const onText: Record<Step, (ctx: Context, text: string) => Promise<unknown>> = {
  email: onEmail,
  code: onCode,
  numberService: onNumberService,
  numberCountry: onNumberCountry,
  boostSearch: onBoostSearch,
  boostLink: onBoostLink,
  boostQty: onBoostQty,
  accountSearch: onAccountSearch,
  accountQty: onAccountQty,
  phone: onPhone,
  amount: onAmount,
};

// Wallets are personal: private chats only.
bot.use(async (ctx, next) => {
  if (ctx.chat?.type !== "private" || !ctx.from) return;
  if (ctx.callbackQuery) ctx.answerCallbackQuery().catch(() => {});
  await next();
});

bot.use(auth, confirmations, numbers, boost, accounts, wallet, orders, referrals, support);

bot.on("message:text", async (ctx) => {
  const step = stateOf(ctx).step;
  const text = ctx.message.text.trim();
  if (!step || text.startsWith("/")) {
    await ctx.reply("Send /menu to see what I can do.", { reply_markup: menuButton() });
    return;
  }
  await onText[step](ctx, text);
});

bot.on("callback_query", async (ctx) => {
  await ctx.reply("That button no longer works. Send /menu.");
});

export async function handleError(ctx: Context, err: unknown) {
  try {
    if (err instanceof ApiError && err.status === 401) await askEmail(ctx);
    else if (err instanceof ApiError) {
      await ctx.reply(`⚠️ ${esc(err.message)}`, { parse_mode: "HTML", reply_markup: menuButton() });
    } else {
      console.error(err);
      await ctx.reply("⚠️ Something went wrong. Send /menu and try again.");
    }
  } catch (e) {
    console.error(e);
  }
}
