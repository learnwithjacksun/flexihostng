import { isValidObjectId, type Types } from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { syncOrder } from "@/lib/order-sync";
import { numbersClient } from "@/lib/providers/registry";
import { refundOrder } from "@/lib/wallet";
import { Order } from "@/models/order";
import { Provider } from "@/models/provider";
import { OrderError } from "./errors";
import type { OrderDocument } from "./purchase";

type UserLike = { _id: Types.ObjectId };

const notFound = () => new OrderError("not_found", "Order not found", 404);

/** One of the user's orders, refreshed from the provider first when it's still in progress. */
export async function getOrderForUser(user: UserLike, id: string, opts: { sync?: boolean } = {}): Promise<OrderDocument> {
  if (!isValidObjectId(id)) throw notFound();
  await connectDB();
  const order = await Order.findOne({ _id: id, userId: user._id });
  if (!order) throw notFound();
  return opts.sync === false ? order : syncOrder(order);
}

/** Newest first; in-progress orders on the page are refreshed so callers see current status. */
export async function listOrdersForUser(
  user: UserLike,
  opts: { page?: number; limit?: number; status?: string; kind?: string } = {},
) {
  const limit = Math.min(100, Math.max(1, opts.limit ?? 20));
  const page = Math.max(1, opts.page ?? 1);
  const filter: Record<string, unknown> = { userId: user._id };
  if (opts.status) filter.status = opts.status;
  if (opts.kind) filter.kind = opts.kind;

  await connectDB();
  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Order.countDocuments(filter),
  ]);
  const fresh = await Promise.all(orders.map((o) => (o.status === "active" ? syncOrder(o) : o)));
  return { orders: fresh, page, totalPages: Math.max(1, Math.ceil(total / limit)), total };
}

/** Cancel a virtual number that hasn't received a code yet, and refund it. Returns the refunded order. */
export async function cancelNumberOrder(user: UserLike, id: string): Promise<OrderDocument> {
  if (!isValidObjectId(id)) throw notFound();
  await connectDB();
  const order = await Order.findOne({ _id: id, userId: user._id, kind: "numbers" });
  if (!order) throw notFound();

  const synced = await syncOrder(order); // a code may have just arrived
  if (synced.status !== "active" || !synced.externalId) {
    throw new OrderError("cannot_cancel", "This order can no longer be cancelled", 409);
  }

  const provider = await Provider.findById(synced.providerId);
  if (!provider) throw new OrderError("service_unavailable", "Provider unavailable", 503);
  const ok = await numbersClient(provider).setStatus(synced.externalId, 8);
  if (!ok) throw new OrderError("cannot_cancel", "The provider did not allow cancelling this number yet. Try again shortly.", 409);

  await refundOrder(synced._id, undefined, { reason: "cancelled" });
  return (await Order.findById(synced._id)) ?? synced;
}
