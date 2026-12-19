import { numberExpiresAt } from "@/lib/numbers";
import { numbersClient, smmClient } from "@/lib/providers/registry";
import { afterOrderFinal } from "@/lib/referrals";
import { refundOrder } from "@/lib/wallet";
import { emitOrderEvent } from "@/lib/webhooks";
import type { HydratedDocument } from "mongoose";
import { Order, type OrderDoc } from "@/models/order";
import { Provider } from "@/models/provider";

type OrderDocument = HydratedDocument<OrderDoc>;

/**
 * active -> completed exactly once, even when the scheduler and a user's page sync the same order at the
 * same moment. Only the call that wins the transition emits the webhook. Returns the fresh order.
 */
async function markCompleted(order: OrderDocument, metaPatch: Record<string, unknown>, opts: { emit?: boolean } = {}) {
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, status: "active" },
    { $set: { status: "completed", meta: { ...(order.meta as object), ...metaPatch } } },
    { new: true },
  );
  if (updated && opts.emit !== false) await emitOrderEvent(updated, "order.completed");
  return { won: !!updated, order: updated ?? (await Order.findById(order._id)) ?? order };
}

/** Refresh an in-flight order from its provider. Safe to call repeatedly and concurrently. */
export async function syncOrder(order: OrderDocument) {
  if (order.status !== "active" || !order.externalId || !order.providerId) return order;
  const provider = await Provider.findById(order.providerId);
  if (!provider) return order;

  try {
    if (order.kind === "smm") {
      const s = await smmClient(provider).orderStatus(order.externalId);
      const status = s.status.toLowerCase();
      const progress = { providerStatus: s.status, remains: s.remains };
      if (status === "completed") {
        const { won, order: fresh } = await markCompleted(order, progress);
        if (won) await afterOrderFinal(order._id); // % commission on purchases (never throws)
        return fresh;
      }
      if (status === "canceled" || status === "cancelled") {
        order.meta = { ...(order.meta as object), ...progress };
        await order.save();
        await refundOrder(order._id, undefined, { reason: "provider_cancelled" });
        return (await Order.findById(order._id)) ?? order;
      }
      if (status === "partial") {
        const qty = order.quantity || 1;
        const remains = Math.min(s.remains ?? 0, qty);
        // Partly delivered: completed, and the undelivered part refunded (that refund emits order.partial).
        const { won, order: fresh } = await markCompleted(order, progress, { emit: false });
        if (won) {
          await refundOrder(order._id, Math.floor((order.price * remains) / qty));
          await afterOrderFinal(order._id); // on the part that was delivered
        }
        return (await Order.findById(order._id)) ?? fresh;
      }
      order.meta = { ...(order.meta as object), ...progress };
      await order.save();
    } else if (order.kind === "numbers") {
      const client = numbersClient(provider);
      const externalId = order.externalId;
      const complete = async (code: string | undefined) => {
        const { won, order: fresh } = await markCompleted(order, { code });
        if (won) {
          client.setStatus(externalId, 6).catch(() => {});
          await afterOrderFinal(order._id);
        }
        return fresh;
      };

      const s = await client.status(externalId);
      if (s.state === "ok") return await complete(s.code);
      if (s.state === "cancel") {
        await refundOrder(order._id, undefined, { reason: "provider_cancelled" });
        return (await Order.findById(order._id)) ?? order;
      }

      const expiresAt = numberExpiresAt(order);
      if (expiresAt && Date.now() >= expiresAt.getTime()) {
        const cancelled = await client.setStatus(externalId, 8).catch(() => false);
        if (!cancelled) {
          // The provider refuses to cancel a rental that just received its code: don't lose it.
          const again = await client.status(externalId).catch(() => null);
          if (again?.state === "ok") return await complete(again.code);
        }
        await refundOrder(order._id, undefined, { reason: "expired" });
        return (await Order.findById(order._id)) ?? order;
      }
    }
  } catch (err) {
    console.error(`[order-sync] ${order.reference}`, err);
  }
  return order;
}
