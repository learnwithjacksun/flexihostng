import { numbersClient, smmClient } from "@/lib/providers/registry";
import { refundOrder } from "@/lib/wallet";
import type { HydratedDocument } from "mongoose";
import { Order, type OrderDoc } from "@/models/order";
import { Provider } from "@/models/provider";

type OrderDocument = HydratedDocument<OrderDoc>;

const NUMBER_TTL_MS = 25 * 60 * 1000; // one-time rentals expire in ~20 min upstream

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
      const s = await client.status(order.externalId);
      if (s.state === "ok") {
        order.meta = { ...(order.meta as object), code: s.code };
        order.status = "completed";
        await order.save();
        client.setStatus(order.externalId, 6).catch(() => {});
      } else if (s.state === "cancel") {
        await order.save();
        await refundOrder(order._id);
        return (await Order.findById(order._id)) ?? order;
      } else if (Date.now() - new Date(order.createdAt).getTime() > NUMBER_TTL_MS) {
        await client.setStatus(order.externalId, 8).catch(() => {});
        await refundOrder(order._id);
        return (await Order.findById(order._id)) ?? order;
      }
    }
  } catch (err) {
    console.error(`[order-sync] ${order.reference}`, err);
  }
  return order;
}
