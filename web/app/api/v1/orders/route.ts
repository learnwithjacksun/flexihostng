import { ApiError, apiRoute, intParam, json } from "@/lib/api-v1";
import { listOrdersForUser } from "@/lib/orders/manage";
import { toPublicOrder } from "@/lib/public-order";

const STATUSES = ["processing", "active", "completed", "failed", "refunded", "review"];
const KINDS: Record<string, string> = { numbers: "numbers", boosting: "smm", accounts: "accounts" };

/** GET /api/v1/orders?status=&kind=&page=&limit= */
export const GET = apiRoute(async (request, { user }) => {
  const sp = new URL(request.url).searchParams;
  const status = sp.get("status")?.trim() || undefined;
  const kind = sp.get("kind")?.trim() || undefined;
  if (status && !STATUSES.includes(status)) throw new ApiError("invalid_request", `status must be one of: ${STATUSES.join(", ")}`, 400);
  if (kind && !KINDS[kind]) throw new ApiError("invalid_request", "kind must be one of: numbers, boosting, accounts", 400);

  const { orders, page, totalPages, total } = await listOrdersForUser(user, {
    page: intParam(sp, "page", 1, 1, 100_000),
    limit: intParam(sp, "limit", 20, 1, 100),
    status,
    kind: kind ? KINDS[kind] : undefined,
  });
  // Lists never include account credentials: fetch a single order for those.
  return json({ data: orders.map((o) => toPublicOrder(o)), page, total_pages: totalPages, total });
});
