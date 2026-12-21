import { ApiError, api, lockedBonusLine, type Me } from "../api.js";
import { askEmail } from "../common.js";
import { bold, italic, naira, plain } from "../format.js";
import { choices, say, send } from "../router.js";
import { stateOf, type Action } from "../session.js";

type Gateways = { gateways: { id: string; label: string; available: boolean }[]; min: number; max: number };
type Tx = { type: string; status: string; amount: number; description: string | null; createdAt: string };

const me = async (chat: string) => (await api<Me>("/api/auth/me", { user: chat })).user;

export async function home(chat: string) {
  stateOf(chat).pending = undefined;
  const user = await me(chat);
  if (!user) return askEmail(chat);
  const c = choices([
    ["➕ Top up", () => topUp(chat)],
    ["🧾 Transactions", () => transactions(chat)],
  ]);
  const locked = user.lockedBonus ? `\n${plain(lockedBonusLine(user.lockedBonus, naira))}` : "";
  await say(chat, `💰 *Wallet*\n\nBalance: ${bold(naira(user.balance))}${locked}\n\n${c.text}\n0. Menu`, { options: c.options });
}

async function transactions(chat: string) {
  const { items } = await api<{ items: Tx[] }>("/api/transactions", { user: chat });
  const text = items
    .slice(0, 10)
    .map((t) => {
      const sign = t.type === "purchase" ? "−" : "+";
      const state = t.status === "success" ? "" : ` (${plain(t.status)})`;
      const date = new Date(t.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
      return `${sign}${naira(t.amount)} · ${plain(t.description ?? t.type)}${state}\n${italic(date)}`;
    })
    .join("\n\n");
  await say(chat, `🧾 *Recent transactions*\n\n${text || "Nothing yet."}\n\n0. ‹ Wallet`, { back: () => home(chat) });
}

export async function topUp(chat: string) {
  stateOf(chat).pending = undefined;
  const user = await me(chat);
  if (!user) return askEmail(chat);
  if (!user.phone) {
    return say(chat, "📞 Send your Nigerian phone number (needed once, for payments).", {
      back: () => home(chat),
      onText: (text) => onPhone(chat, text),
    });
  }
  await askAmount(chat);
}

async function onPhone(chat: string, text: string) {
  await api("/api/user/phone", { user: chat, body: { phone: text } });
  await askAmount(chat);
}

async function askAmount(chat: string) {
  const { min, max } = await api<Gateways>("/api/wallet/topup");
  await say(chat, `How much do you want to add? Type an amount in naira (₦${min.toLocaleString()} – ₦${max.toLocaleString()}).`, {
    back: () => home(chat),
    onText: (text) => onAmount(chat, text),
  });
}

async function onAmount(chat: string, text: string) {
  const amount = Number(text.replace(/[₦,\s]/g, ""));
  const { gateways, min, max } = await api<Gateways>("/api/wallet/topup");
  if (!Number.isInteger(amount) || amount < min || amount > max) {
    await send(chat, `Enter a whole amount between ₦${min.toLocaleString()} and ₦${max.toLocaleString()}.`);
    return;
  }
  const open = gateways.filter((g) => g.available);
  if (!open.length) return say(chat, "No payment method is available right now.\n\nSend *menu* for the main menu.");
  const c = choices(open.map((g): [string, Action] => [plain(g.label), () => pay(chat, amount, g.id)]));
  await say(chat, `Top up ${bold(`₦${amount.toLocaleString()}`)} with:\n\n${c.text}\n0. ‹ Back`, {
    options: c.options,
    back: () => askAmount(chat),
  });
}

async function pay(chat: string, amount: number, gateway: string) {
  const d = await api<{ checkoutUrl: string; reference: string }>("/api/wallet/topup", {
    user: chat,
    body: { amount, gateway },
  });
  const c = choices([["✅ I've paid", () => verify(chat, d.reference)]]);
  await say(
    chat,
    `💳 Open this link to add ${bold(`₦${amount.toLocaleString()}`)}:\n${d.checkoutUrl}\n\nWhen you've paid, come back and reply *1*.\n\n${c.text}\n0. Menu`,
    { options: c.options },
  );
}

async function verify(chat: string, reference: string) {
  try {
    const { status } = await api<{ status: string }>("/api/wallet/verify", { user: chat, body: { reference } });
    if (status === "success") {
      const user = await me(chat);
      return say(chat, `✅ Payment received.${user ? ` Balance: ${bold(naira(user.balance))}` : ""}\n\nSend *menu* for the main menu.`);
    }
    if (status === "failed") {
      const c = choices([["Try again", () => topUp(chat)]]);
      return say(chat, `❌ That payment failed.\n\n${c.text}\n0. Menu`, { options: c.options });
    }
    await send(chat, "⏳ Not confirmed yet. Wait a minute, then reply *1* again.");
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return say(chat, "I can't find that payment.\n\nSend *menu* for the main menu.");
    throw err;
  }
}
