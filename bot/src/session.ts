import type { Context } from "grammy";

export type Step =
  | "email"
  | "code"
  | "numberService"
  | "numberCountry"
  | "boostSearch"
  | "boostLink"
  | "boostQty"
  | "accountSearch"
  | "accountQty"
  | "phone"
  | "amount";

export type Listing = { slug: string; title: string; stock: number; description: string | null; price: number };

export type State = {
  seen: number;
  /** What the next typed message means. */
  step?: Step;
  email?: string;
  /** Referral code from a /start link or a "ref CODE" message, sent with sign-in (counts for new accounts only). */
  ref?: string;
  numberService?: { code: string; name: string };
  boost?: { platform: string; query: string; serviceId?: string; link?: string };
  accounts?: { category: string; query: string; page: number; version: number; items: Listing[]; picked?: Listing };
  amount?: number;
  /** The one purchase waiting for a Confirm tap. */
  pending?: { token: string; expires: number; run: (ctx: Context) => Promise<unknown> };
};

const states = new Map<number, State>();

export function stateOf(ctx: Context): State {
  const id = ctx.from!.id;
  let s = states.get(id);
  if (!s) states.set(id, (s = { seen: Date.now() }));
  s.seen = Date.now();
  return s;
}

export function resetStep(ctx: Context) {
  const s = stateOf(ctx);
  s.step = undefined;
  s.pending = undefined;
}

export const forget = (userId: number) => states.delete(userId);

setInterval(() => {
  for (const [id, s] of states) if (Date.now() - s.seen > 60 * 60_000) states.delete(id);
}, 10 * 60_000).unref();

// One update at a time per user, so two quick taps can't run side by side.
const queues = new Map<number, Promise<void>>();

export function enqueue(userId: number, job: () => Promise<void>) {
  const next = (queues.get(userId) ?? Promise.resolve()).then(job).catch((e) => console.error(e));
  queues.set(userId, next);
  next.finally(() => {
    if (queues.get(userId) === next) queues.delete(userId);
  });
}

export const drain = () => Promise.allSettled([...queues.values()]);

const seenUpdates = new Set<number>();

/** True the first time an update id is seen (Telegram can deliver one twice). */
export function firstSighting(updateId: number) {
  if (seenUpdates.has(updateId)) return false;
  seenUpdates.add(updateId);
  if (seenUpdates.size > 2000) seenUpdates.delete(seenUpdates.values().next().value!);
  return true;
}
