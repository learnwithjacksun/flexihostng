import { jsonError } from "@/lib/api";
import { accountsClient, activeProvider, requireRate, withMarkupKobo } from "@/lib/providers/registry";
import { OrderError } from "@/lib/orders/errors";
import { ProviderError } from "@/lib/providers/types";

/** Public catalog proxy: hides the provider key and adds our markup. */
export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  try {
    const provider = await activeProvider("accounts");
    const rate = await requireRate(provider);
    const client = accountsClient(provider);
    const [listings, categories] = await Promise.all([
      client.listings({
        search: sp.get("search") || undefined,
        categoryId: sp.get("category") || undefined,
        page: Number(sp.get("page")) || 1,
      }),
      client.categories().catch(() => []),
    ]);
    return Response.json({
      categories,
      page: listings.page,
      lastPage: listings.lastPage,
      items: listings.items.map((l) => ({
        slug: l.slug,
        title: l.title,
        stock: l.stock,
        description: l.description ?? null,
        price: withMarkupKobo(l.priceNgn, provider, rate),
      })),
    });
  } catch (err) {
    if (err instanceof OrderError) return err.toResponse();
    console.error("[accounts/listings]", err);
    return jsonError(err instanceof ProviderError ? err.message : "Could not load accounts", 502);
  }
}
