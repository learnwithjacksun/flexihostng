import { ApiError, apiRoute, json } from "@/lib/api-v1";
import { OrderError } from "@/lib/orders/errors";
import { activeProvider, numbersClient, requireRate, withMarkupKobo } from "@/lib/providers/registry";
import { ProviderError } from "@/lib/providers/types";

/** GET /api/v1/numbers/price?service=wa&country=187 */
export const GET = apiRoute(async (request) => {
  const sp = new URL(request.url).searchParams;
  const service = sp.get("service")?.trim();
  const country = sp.get("country")?.trim();
  if (!service || !country) throw new ApiError("invalid_request", "service and country are required", 400);

  const provider = await activeProvider("numbers");
  const rate = await requireRate(provider);
  try {
    const { cost, count } = await numbersClient(provider).price(service, country);
    return json({
      data: { service, country, price_kobo: cost ? withMarkupKobo(cost, provider, rate) : null, currency: "NGN", available: count },
    });
  } catch (err) {
    if (err instanceof ProviderError) throw new OrderError("provider_error", err.message, 502);
    throw err;
  }
});
