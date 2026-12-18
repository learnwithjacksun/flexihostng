import { ApiError } from "./api.js";
import { askEmail, showMenu } from "./common.js";
import { help } from "./flows/auth.js";
import { showSupport } from "./flows/support.js";
import { listOrders } from "./flows/orders.js";
import { referralCodeIn } from "./flows/referrals.js";
import { bold, numbered, plain } from "./format.js";
import { stateOf, type Action, type Screen } from "./session.js";

type Sender = (chat: string, text: string) => Promise<void>;
let sender: Sender = async () => {
  throw new Error("WhatsApp client not ready");
};

/** client.ts plugs in the real WhatsApp send here. */
export const setSender = (fn: Sender) => {
  sender = fn;
};

/** Send a message without changing what the user's next reply means. */
export const send = (chat: string, text: string) => sender(chat, text);

/** Send a screen: the user's next reply is read against it. */
export async function say(chat: string, text: string, screen: Screen = {}) {
  stateOf(chat).screen = screen;
  await sender(chat, text);
}

/** A numbered list of choices, as text plus the options to put on the screen. */
export function choices(items: [label: string, run: Action][], start = 1) {
  return {
    text: numbered(
      items.map(([label]) => label),
      start,
    ),
    options: new Map(items.map(([, run], i) => [String(start + i), run])),
  };
}

const GREETINGS = new Set(["menu", "start", "hi", "hello", "hey", "home"]);

/** Handle one text message from a private chat. Called one at a time per chat. */
export async function handle(chat: string, raw: string) {
  try {
    await route(chat, raw.trim());
  } catch (err) {
    await reportError(chat, err);
  }
}

async function route(chat: string, text: string) {
  const s = stateOf(chat);
  const word = text.toLowerCase();

  // A purchase is waiting: only an immediate YES carries it out.
  if (s.pending) {
    const pending = s.pending;
    s.pending = undefined; // used up before anything runs
    if (word === "yes") {
      if (pending.expires < Date.now()) {
        await send(chat, "That confirmation has expired. Nothing was bought.");
        return showMenu(chat);
      }
      await send(chat, "⏳ Processing…");
      await pending.run();
      return;
    }
    await send(chat, "✖️ Cancelled. Nothing was bought.");
    if (!GREETINGS.has(word) && word !== "cancel" && word !== "0") return showMenu(chat);
  }

  // The pre-filled referral link ("Hi! My referral code is …") or "ref CODE": keep it for sign-up.
  const refCode = referralCodeIn(text);
  if (refCode) {
    s.ref = refCode;
    await send(chat, `🎁 Referral code ${bold(refCode)} saved. It counts if you're creating a new account.`);
    return showMenu(chat);
  }

  if (word === "yes") {
    await send(chat, "There's nothing to confirm. Send *orders* to check your orders.");
    return;
  }
  if (GREETINGS.has(word) || word === "cancel") return showMenu(chat);
  if (word === "help") return help(chat);
  if (word === "support") return showSupport(chat);
  if (word === "orders") return listOrders(chat, 1);

  const screen = s.screen;
  if (!screen) return showMenu(chat);
  if (word === "0") return (screen.back ?? (() => showMenu(chat)))();
  const option = screen.options?.get(text);
  if (option) return option();
  if (screen.onText && text) return screen.onText(text);
  await send(chat, "Reply with one of the numbers above, or send *menu*.");
}

async function reportError(chat: string, err: unknown) {
  try {
    if (err instanceof ApiError && err.status === 401) await askEmail(chat);
    else if (err instanceof ApiError) await send(chat, `⚠️ ${plain(err.message)}\n\nTry again, or send *menu*.`);
    else {
      console.error(err);
      await send(chat, "⚠️ Something went wrong. Send *menu* and try again.");
    }
  } catch (e) {
    console.error(e);
  }
}
