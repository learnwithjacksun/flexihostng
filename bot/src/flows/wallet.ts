import { Composer, InlineKeyboard, type Context } from "grammy";
import { ApiError, api, lockedBonusLine, type Me } from "../api.js";
import { askEmail } from "../common.js";
import { resetStep, stateOf } from "../session.js";
import { esc, grid, menuButton, naira, show } from "../ui.js";

type Gateways = { gateways: { id: string; label: string; available: boolean }[]; min: number; max: number };
type Tx = { type: string; status: string; amount: number; description: string | null; createdAt: string };

export const wallet = new Composer();

const me = async (ctx: Context) => (await api<Me>("/api/auth/me", { user: ctx.from!.id })).user;

wallet.callbackQuery("w:home", async (ctx) => {
  resetStep(ctx);
  const user = await me(ctx);
  if (!user) return askEmail(ctx);
  await show(
    ctx,
    `💰 <b>Wallet</b>\n\nBalance: <b>${naira(user.balance)}</b>${user.lockedBonus ? `\n${esc(lockedBonusLine(user.lockedBonus, naira))}` : ""}`,
    new InlineKeyboard().text("➕ Top up", "w:topup").text("🧾 Transactions", "w:tx").row().text("🏠 Menu", "menu"),
  );
});

wallet.callbackQuery("w:tx", async (ctx) => {
  const { items } = await api<{ items: Tx[] }>("/api/transactions", { user: ctx.from.id });
  const text = items
    .slice(0, 10)
    .map((t) => {
      const sign = t.type === "purchase" ? "−" : "+";
      const state = t.status === "success" ? "" : ` (${t.status})`;
      const date = new Date(t.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
      return `${sign}${naira(t.amount)} · ${esc(t.description ?? t.type)}${state}\n<i>${date}</i>`;
    })
    .join("\n\n");
  await show(ctx, `🧾 <b>Recent transactions</b>\n\n${text || "Nothing yet."}`, new InlineKeyboard().text("‹ Wallet", "w:home").text("🏠 Menu", "menu"));
});

async function askAmount(ctx: Context) {
  const { min, max } = await api<Gateways>("/api/wallet/topup");
  stateOf(ctx).step = "amount";
  const presets = [1000, 2000, 5000, 10000].filter((n) => n >= min && n <= max);
  await show(
    ctx,
    `How much do you want to add? Tap or type an amount in naira (₦${min.toLocaleString()} – ₦${max.toLocaleString()}).`,
    grid(new InlineKeyboard(), presets.map((n) => [`₦${n.toLocaleString()}`, `wa:${n}`])).text("🏠 Menu", "menu"),
  );
}

wallet.callbackQuery("w:topup", async (ctx) => {
  resetStep(ctx);
  const user = await me(ctx);
  if (!user) return askEmail(ctx);
  if (!user.phone) {
    stateOf(ctx).step = "phone";
    return show(ctx, "📞 Send your Nigerian phone number (needed once, for payments).", menuButton());
  }
  await askAmount(ctx);
});

export async function onPhone(ctx: Context, text: string) {
  await api("/api/user/phone", { user: ctx.from!.id, body: { phone: text } });
  await askAmount(ctx);
}

export async function onAmount(ctx: Context, text: string) {
  const amount = Number(text.replace(/[₦,\s]/g, ""));
  const { gateways, min, max } = await api<Gateways>("/api/wallet/topup");
  if (!Number.isInteger(amount) || amount < min || amount > max) {
    await ctx.reply(`Enter a whole amount between ₦${min.toLocaleString()} and ₦${max.toLocaleString()}.`);
    return;
  }
  const open = gateways.filter((g) => g.available);
  if (!open.length) return show(ctx, "No payment method is available right now.", menuButton());
  const s = stateOf(ctx);
  s.amount = amount;
  s.step = undefined;
  await show(
    ctx,
    `Top up <b>₦${amount.toLocaleString()}</b> with:`,
    grid(new InlineKeyboard(), open.map((g) => [g.label, `wg:${g.id}`])).text("🏠 Menu", "menu"),
  );
}

wallet.callbackQuery(/^wa:(\d+)$/, (ctx) => onAmount(ctx, ctx.match[1]!));

wallet.callbackQuery(/^wg:(\w+)$/, async (ctx) => {
  const s = stateOf(ctx);
  const amount = s.amount;
  if (!amount) return show(ctx, "Let's start again.", new InlineKeyboard().text("➕ Top up", "w:topup"));
  s.amount = undefined;
  const d = await api<{ checkoutUrl: string; reference: string }>("/api/wallet/topup", {
    user: ctx.from.id,
    body: { amount, gateway: ctx.match[1] },
  });
  await show(
    ctx,
    `Tap <b>Pay now</b> to add <b>₦${amount.toLocaleString()}</b>, then come back and tap <b>I've paid</b>.`,
    new InlineKeyboard().url("💳 Pay now", d.checkoutUrl).row().text("✅ I've paid", `wp:${d.reference}`).row().text("🏠 Menu", "menu"),
  );
});

wallet.callbackQuery(/^wp:([\w-]+)$/, async (ctx) => {
  try {
    const { status } = await api<{ status: string }>("/api/wallet/verify", { user: ctx.from.id, body: { reference: ctx.match[1] } });
    if (status === "success") {
      const user = await me(ctx);
      return show(ctx, `✅ Payment received.${user ? ` Balance: <b>${naira(user.balance)}</b>` : ""}`, menuButton());
    }
    if (status === "failed") {
      return show(ctx, "❌ That payment failed.", new InlineKeyboard().text("Try again", "w:topup").text("🏠 Menu", "menu"));
    }
    await ctx.reply("⏳ Not confirmed yet. Wait a minute, then tap “I've paid” again.");
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return show(ctx, "I can't find that payment.", menuButton());
    throw err;
  }
});
