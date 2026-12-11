import { z } from "zod";
import { apiRoute, idempotencyKey, readBody } from "@/lib/api-v1";
import { purchaseResponse } from "@/lib/api-v1-orders";
import { buyAccounts } from "@/lib/orders/purchase";

const schema = z.object({
  slug: z.string({ error: "slug is required (from GET /accounts/listings)" }).trim().min(1, "slug is required").max(200),
  quantity: z.number({ error: "quantity must be a number" }).int("quantity must be a whole number").min(1).max(100).default(1),
});

/** POST /api/v1/orders/accounts  { slug, quantity } */
export const POST = apiRoute(async (request, auth) => {
  const body = await readBody(request, schema);
  const clientRef = idempotencyKey(request);
  return purchaseResponse(auth, () =>
    buyAccounts(auth.user, body, { source: "api", clientRef, apiKeyId: auth.apiKey._id }),
  );
});
