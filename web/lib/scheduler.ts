import { connectDB } from "@/lib/mongodb";
import { syncOrder } from "@/lib/order-sync";
import { dispatchDue } from "@/lib/webhooks";
import { Order } from "@/models/order";

/** Run `fn` over `items`, at most `limit` at a time. */
async function pool<T>(items: T[], limit: number, fn: (item: T) => Promise<unknown>) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: Math.min(limit, queue.length) }, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) await fn(item);
    }),
  );
}

/**
 * One scheduler pass, safe to run often and concurrently:
 * 1. refresh in-flight orders from providers, numbers first (codes and expiry are time-sensitive),
 *    oldest-checked first, so codes arrive, expired numbers refund and boosts complete with nobody watching;
 * 2. send due webhook deliveries (each is leased, so overlapping passes never double-send).
 */
export async function runTick() {
  const started = Date.now();
  await connectDB();

  const numbers = await Order.find({ status: "active", kind: "numbers" }).sort({ lastSyncedAt: 1 }).limit(30);
  const boosts = await Order.find({
    status: "active",
    kind: "smm",
    $or: [{ lastSyncedAt: null }, { lastSyncedAt: { $lte: new Date(Date.now() - 60_000) } }],
  })
    .sort({ lastSyncedAt: 1 })
    .limit(15);

  const due = [...numbers, ...boosts];
  // Stamp first so a slow provider can't starve other orders of their turn.
  if (due.length) await Order.updateMany({ _id: { $in: due.map((o) => o._id) } }, { $set: { lastSyncedAt: new Date() } });
  let changed = 0;
  await pool(due, 5, async (o) => {
    const fresh = await syncOrder(o);
    if (fresh.status !== "active") changed++;
  });

  const webhooks = await dispatchDue(25);
  return { synced: due.length, finished: changed, webhooks, ms: Date.now() - started };
}
