import { ProviderError, type AccountListing, type AccountsClient, type ProviderConfig } from "./types";

type Envelope = { success: boolean; message?: string; data?: unknown; meta?: Record<string, unknown> };

const toListing = (l: Record<string, unknown>): AccountListing => ({
  slug: String(l.slug),
  title: String(l.title ?? l.name ?? l.slug),
  priceNgn: Number(l.price_ngn ?? l.total_price ?? 0),
  stock: Number(l.available_stock ?? 0),
  category: (l.category as { name?: string } | undefined)?.name ?? (typeof l.category === "string" ? l.category : undefined),
  description: typeof l.description === "string" ? l.description : undefined,
});

/** YoungPG Media reseller API: JSON, `X-API-Key` header, prefixed /api/v1. */
export function youngpgAccounts(cfg: ProviderConfig): AccountsClient {
  const root = cfg.baseUrl.replace(/\/+$/, "").replace(/\/api\/v1$/, "");

  async function call(path: string, init: RequestInit = {}) {
    let res: Response;
    try {
      res = await fetch(`${root}/api/v1${path}`, {
        ...init,
        headers: { "X-API-Key": cfg.apiKey, "Content-Type": "application/json", ...init.headers },
        signal: AbortSignal.timeout(30_000),
      });
    } catch {
      throw new ProviderError("Provider unreachable", true);
    }
    const json = (await res.json().catch(() => null)) as Envelope | null;
    if (!res.ok || !json?.success) {
      // 400/401/403/404/422 are definite rejections; 5xx and 429 may or may not have acted.
      const ambiguous = res.status >= 500;
      throw new ProviderError(json?.message || `Provider error (${res.status})`, ambiguous);
    }
    return json;
  }

  return {
    async balance() {
      const j = await call("/user/balance");
      return { balance: Number((j.data as { balance_ngn: string }).balance_ngn) };
    },
    async categories() {
      const j = await call("/categories");
      return ((j.data as Record<string, unknown>[]) || []).map((c) => ({
        id: String(c.id),
        name: String(c.name ?? c.title ?? c.id),
      }));
    },
    async listings({ search, categoryId, page = 1 }) {
      const qs = new URLSearchParams({ per_page: "24", page: String(page) });
      if (search) qs.set("search", search);
      if (categoryId) qs.set("category_id", categoryId);
      const j = await call(`/listings?${qs}`);
      const raw = j.data as unknown;
      const rows = (Array.isArray(raw) ? raw : (raw as { data?: unknown[] })?.data ?? []) as Record<string, unknown>[];
      const meta = (j.meta ?? (raw as { meta?: Record<string, unknown> })?.meta ?? {}) as Record<string, number>;
      return {
        items: rows.map(toListing),
        page: Number(meta.current_page ?? page),
        lastPage: Number(meta.last_page ?? 1),
      };
    },
    async listing(slug) {
      const j = await call(`/listings/${encodeURIComponent(slug)}`);
      return toListing(j.data as Record<string, unknown>);
    },
    async purchase({ slug, quantity }) {
      // Not retry-safe upstream: callers must treat `ambiguous` errors as "needs review".
      const j = await call("/purchase", { method: "POST", body: JSON.stringify({ slug, quantity }) });
      const d = j.data as { order_id: string | number; accounts: string[]; amount_ngn: string | number };
      return { orderId: String(d.order_id), accounts: d.accounts ?? [], amountNgn: Number(d.amount_ngn) };
    },
  };
}
