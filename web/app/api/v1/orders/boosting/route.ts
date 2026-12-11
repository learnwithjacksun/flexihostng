import { z } from "zod";
import { apiRoute, idempotencyKey, readBody } from "@/lib/api-v1";
import { purchaseResponse } from "@/lib/api-v1-orders";
import { buyBoost } from "@/lib/orders/purchase";

const schema = z.object({
  service_id: z.string({ error: "service_id is required (an id from GET /boosting/services)" }).trim().min(1, "service_id is required"),
  link: z.string({ error: "link is required" }).trim().min(3, "link is required").max(500),
  quantity: z.number({ error: "quantity is required and must be a number" }).int("quantity must be a whole number").min(1).max(100_000_000),
});

/** POST /api/v1/orders/boosting  { service_id, link, quantity } */
export const POST = apiRoute(async (request, auth) => {
  const body = await readBody(request, schema);
  const clientRef = idempotencyKey(request);
  return purchaseResponse(auth, () =>
    buyBoost(
      auth.user,
      { serviceId: body.service_id, link: body.link, quantity: body.quantity },
      { source: "api", clientRef, apiKeyId: auth.apiKey._id },
    ),
  );
});
