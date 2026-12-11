import { z } from "zod";
import { apiRoute, idempotencyKey, readBody } from "@/lib/api-v1";
import { purchaseResponse } from "@/lib/api-v1-orders";
import { buyNumber } from "@/lib/orders/purchase";

const schema = z.object({
  service: z.string({ error: "service is required (a code from GET /numbers/services)" }).trim().min(1, "service is required").max(50),
  country: z.string({ error: "country is required (an id from GET /numbers/countries)" }).trim().min(1, "country is required").max(50),
});

/** POST /api/v1/orders/numbers  { service, country } */
export const POST = apiRoute(async (request, auth) => {
  const body = await readBody(request, schema);
  const clientRef = idempotencyKey(request);
  return purchaseResponse(auth, () =>
    buyNumber(auth.user, body, { source: "api", clientRef, apiKeyId: auth.apiKey._id }),
  );
});
