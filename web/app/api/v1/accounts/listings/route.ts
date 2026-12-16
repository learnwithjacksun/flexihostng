import { apiRoute, intParam, json } from "@/lib/api-v1";
import { OrderError } from "@/lib/orders/errors";
import { accountsClient, activeProvider, requireRate, withMarkupKobo } from "@/lib/providers/registry";
import { ProviderError } from "@/lib/providers/types";

/** GET /api/v1/accounts/listings?search=&category=&page= */
export const GET = apiRoute(async (request) => {
  const sp = new URL(request.url).searchParams;
  const page = intParam(sp, "page", 1, 1, 10_000);
  const provider = await activeProvider("accounts");
  const rate = await requireRate(provider);
  try {
    const listings = await accountsClient(provider).listings({
      search: sp.get("search")?.trim() || undefined,
      categoryId: sp.get("category")?.trim() || undefined,
      page,
    });
    return json({
      data: listings.items.map((l) => ({
        slug: l.slug,
        title: l.title,
        description: l.description ?? null,
        stock: l.stock,
        price_kobo: withMarkupKobo(l.priceNgn, provider, rate),
        currency: "NGN",
      })),
      page: listings.page,
      total_pages: listings.lastPage,
    });
  } catch (err) {
    if (err instanceof ProviderError) throw new OrderError("provider_error", err.message, 502);
    throw err;
  }
});
