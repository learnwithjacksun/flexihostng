import { ApiError, api, type Me } from "./api.js";
import { home as accountsHome } from "./flows/accounts.js";
import { help, onEmail } from "./flows/auth.js";
import { home as boostHome } from "./flows/boost.js";
import { home as numbersHome } from "./flows/numbers.js";
import { listOrders } from "./flows/orders.js";
import { showReferrals } from "./flows/referrals.js";
import { showSupport } from "./flows/support.js";
import { home as walletHome, topUp } from "./flows/wallet.js";
import { HINT, bold, naira, plain } from "./format.js";
import { choices, say, send } from "./router.js";
import { stateOf, type Action } from "./session.js";

export async function askEmail(chat: string) {
  const s = stateOf(chat);
  s.pending = undefined;
  const ref = s.ref
    ? `\n\n🎁 Referral code ${bold(s.ref)} will be applied if this is a new account.`
    : "\n\nHave a referral code? Send it first, like: ref ABC1234";
  await say(
    chat,
    `👋 *Sign in to Flexihost*\n\nSend your email address and we'll email you a 5-digit code. It's the same account and wallet as the website.${ref}`,
    { onText: (text) => onEmail(chat, text) },
  );
}

export async function showMenu(chat: string) {
  stateOf(chat).pending = undefined;
  const { user } = await api<Me>("/api/auth/me", { user: chat });
  if (!user) return askEmail(chat);
  const menu = choices([
    ["🛒 Buy account", () => accountsHome(chat)],
    ["🚀 Boost", () => boostHome(chat)],
    ["📱 Get number", () => numbersHome(chat)],
    ["💰 Wallet", () => walletHome(chat)],
    ["📦 My orders", () => listOrders(chat, 1)],
    ["🎁 Refer & earn", () => showReferrals(chat)],
    ["💬 Support", () => showSupport(chat)],
    ["❓ Help", () => help(chat)],
  ]);
  await say(chat, `*Flexihost*\n${plain(user.email)}\nBalance: ${bold(naira(user.balance))}\n\n${menu.text}\n\n${HINT}`, {
    options: menu.options,
  });
}

/** Show `text` and wait for YES. Any other reply cancels it (see router.ts). */
export async function confirm(chat: string, text: string, run: Action, back?: Action) {
  const s = stateOf(chat);
  s.pending = { run, expires: Date.now() + 10 * 60_000 };
  await say(chat, `${text}\n\nReply *YES* to confirm, or anything else to cancel.`, { back });
}

/** Place an order. Returns the order id, or undefined after explaining what went wrong. */
export async function purchase(chat: string, path: string, body: unknown): Promise<string | undefined> {
  try {
    const { orderId } = await api<{ orderId: string }>(path, { user: chat, body, timeoutMs: 100_000 });
    return orderId;
  } catch (err) {
    if (!(err instanceof ApiError)) throw err;
    if (err.status === 401) await askEmail(chat);
    else if (err.code === "insufficient_balance") {
      const c = choices([["➕ Top up", () => topUp(chat)]]);
      await say(chat, `💸 Your wallet balance is too low for this order.\n\n${c.text}\n0. Menu`, { options: c.options });
    } else if (err.unknownOutcome) {
      const c = choices([["📦 My orders", () => listOrders(chat, 1)]]);
      await say(chat, `⚠️ We couldn't confirm whether your order went through. Check *My orders* before trying again.\n\n${c.text}\n0. Menu`, {
        options: c.options,
      });
    } else await send(chat, `⚠️ ${plain(err.message)}\n\nSend *menu* to start again.`);
    return undefined;
  }
}
