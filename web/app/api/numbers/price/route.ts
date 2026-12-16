import { jsonError } from "@/lib/api";
import { activeProvider, numbersClient, requireRate, withMarkupKobo } from "@/lib/providers/registry";
import { OrderError } from "@/lib/orders/errors";
import { ProviderError } from "@/lib/providers/types";

export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  const service = sp.get("service")?.trim();
  const country = sp.get("country")?.trim();
  if (!service || !country) return jsonError("Pick a service and country");

  try {
    const provider = await activeProvider("numbers");
    const rate = await requireRate(provider);
    const { cost, count } = await numbersClient(provider).price(service, country);
    return Response.json({ price: withMarkupKobo(cost, provider, rate), count });
  } catch (err) {
    if (err instanceof OrderError) return err.toResponse();
    return jsonError(err instanceof ProviderError ? err.message : "Could not get the price", 502);
  }
}
