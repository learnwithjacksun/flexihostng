import { apiRoute, json } from "@/lib/api-v1";
import { cancelNumberOrder } from "@/lib/orders/manage";
import { toPublicOrder } from "@/lib/public-order";

/** POST /api/v1/orders/{id}/cancel: cancel a waiting number and refund it. */
export const POST = apiRoute<{ id: string }>(async (_req, { user }, { id }) => {
  const order = await cancelNumberOrder(user, id);
  return json({ data: toPublicOrder(order) });
});
