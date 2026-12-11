import { apiRoute, json } from "@/lib/api-v1";
import { getOrderForUser } from "@/lib/orders/manage";
import { toPublicOrder } from "@/lib/public-order";

/** GET /api/v1/orders/{id}: refreshed from the provider first while in progress. */
export const GET = apiRoute<{ id: string }>(async (_req, { user }, { id }) => {
  const order = await getOrderForUser(user, id);
  return json({ data: toPublicOrder(order, { withSecret: true }) });
});
