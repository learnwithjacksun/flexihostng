// Same ideas as bot/src/session.ts, keyed by WhatsApp chat id (e.g. 2348012345678@c.us or …@lid).

export type Action = () => Promise<unknown>;

/** What the last message the bot sent lets the user do next. */
export type Screen = {
  /** "1" → action. */
  options?: Map<string, Action>;
  /** What "0" does. Default: main menu. */
  back?: Action;
  /** Free text (search, email, link, quantity…), when the reply is not one of the options. */
  onText?: (text: string) => Promise<unknown>;
};

export type Listing = { slug: string; title: string; stock: number; description: string | null; price: number };

export type State = {
  seen: number;
  screen?: Screen;
  /** The one purchase waiting for a YES. */
  pending?: { run: Action; expires: number };
  /** The email waiting for its sign-in code. */
  email?: string;
  /** Referral code from the pre-filled link or a "ref CODE" message, sent with sign-in (new accounts only). */
  ref?: string;
};

const states = new Map<string, State>();

export function stateOf(chat: string): State {
  let s = states.get(chat);
  if (!s) states.set(chat, (s = { seen: Date.now() }));
  s.seen = Date.now();
  return s;
}

export const forget = (chat: string) => states.delete(chat);

setInterval(() => {
  for (const [id, s] of states) if (Date.now() - s.seen > 60 * 60_000) states.delete(id);
}, 10 * 60_000).unref();

// One message at a time per chat, so two quick replies can't run side by side.
const queues = new Map<string, Promise<void>>();
let accepting = true;

export function enqueue(chat: string, job: () => Promise<void>) {
  if (!accepting) return;
  const next = (queues.get(chat) ?? Promise.resolve()).then(job).catch((e) => console.error(e));
  queues.set(chat, next);
  next.finally(() => {
    if (queues.get(chat) === next) queues.delete(chat);
  });
}

/** Stop taking new messages and wait for the ones in progress (used on shutdown). */
export function drain() {
  accepting = false;
  return Promise.allSettled([...queues.values()]);
}

const seenMessages = new Set<string>();

/** True the first time a message id is seen. */
export function firstSighting(id: string) {
  if (seenMessages.has(id)) return false;
  seenMessages.add(id);
  if (seenMessages.size > 2000) seenMessages.delete(seenMessages.values().next().value!);
  return true;
}
