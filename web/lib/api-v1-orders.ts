import { type ApiAuth, json } from "@/lib/api-v1";
import { OrderError } from "@/lib/orders/errors";
import { getOrderForUser } from "@/lib/orders/manage";
import type { PurchaseResult } from "@/lib/orders/purchase";
import { toPublicOrder } from "@/lib/public-order";

/**
 * Run a purchase and shape the API response:
 * 201 new order · 200 replayed (same Idempotency-Key) · 202 under review (charged, outcome unknown).
 */
export async function purchaseResponse(auth: ApiAuth, buy: () => Promise<PurchaseResult>) {
  try {
    const { order, replayed } = await buy();
    return json(
      { data: toPublicOrder(order, { withSecret: true }) },
      replayed ? 200 : 201,
      replayed ? { "Idempotent-Replayed": "true" } : {},
    );
  } catch (err) {
    if (err instanceof OrderError && err.code === "needs_review" && err.orderId) {
      const order = await getOrderForUser(auth.user, err.orderId, { sync: false });
      return json({ data: toPublicOrder(order, { withSecret: true }), message: err.message }, 202);
    }
    throw err;
  }
}
