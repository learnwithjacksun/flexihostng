import { apiRoute, json } from "@/lib/api-v1";
import { OrderError } from "@/lib/orders/errors";
import { accountsClient, activeProvider } from "@/lib/providers/registry";
import { ProviderError } from "@/lib/providers/types";

/** GET /api/v1/accounts/categories */
export const GET = apiRoute(async () => {
  const client = accountsClient(await activeProvider("accounts"));
  try {
    const categories = await client.categories();
    return json({ data: categories.map((c) => ({ id: c.id, name: c.name })) });
  } catch (err) {
    if (err instanceof ProviderError) throw new OrderError("provider_error", err.message, 502);
    throw err;
  }
});
