import { numberExpiresAt } from "@/lib/numbers";
import { numbersClient, smmClient } from "@/lib/providers/registry";
import { refundOrder } from "@/lib/wallet";
import type { HydratedDocument } from "mongoose";
import { Order, type OrderDoc } from "@/models/order";
import { Provider } from "@/models/provider";

type OrderDocument = HydratedDocument<OrderDoc>;

/** Refresh an in-flight order from its provider. Safe to call repeatedly. */
export async function syncOrder(order: OrderDocument) {
  if (order.status !== "active" || !order.externalId || !order.providerId) return order;
  const provider = await Provider.findById(order.providerId);
  if (!provider) return order;

  try {
    if (order.kind === "smm") {
      const s = await smmClient(provider).orderStatus(order.externalId);
      const status = s.status.toLowerCase();
      order.meta = { ...(order.meta as object), providerStatus: s.status, remains: s.remains };
      if (status === "completed") {
        order.status = "completed";
      } else if (status === "canceled" || status === "cancelled") {
        await order.save();
        await refundOrder(order._id);
        return (await Order.findById(order._id)) ?? order;
      } else if (status === "partial") {
        const qty = order.quantity || 1;
        const remains = Math.min(s.remains ?? 0, qty);
        order.status = "completed";
        await order.save();
        await refundOrder(order._id, Math.floor((order.price * remains) / qty));
        return (await Order.findById(order._id)) ?? order;
      }
      await order.save();
    } else if (order.kind === "numbers") {
      const client = numbersClient(provider);
      const externalId = order.externalId;
      const complete = async (code: string | undefined) => {
        order.meta = { ...(order.meta as object), code };
        order.status = "completed";
        await order.save();
        client.setStatus(externalId, 6).catch(() => {});
        return order;
      };

      const s = await client.status(externalId);
      if (s.state === "ok") return await complete(s.code);
      if (s.state === "cancel") {
        await refundOrder(order._id);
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
        await refundOrder(order._id);
        return (await Order.findById(order._id)) ?? order;
      }
    }
  } catch (err) {
    console.error(`[order-sync] ${order.reference}`, err);
  }
  return order;
}
