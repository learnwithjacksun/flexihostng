import { handleAuthError, requireUser } from "@/lib/current-user";
import { orderView } from "@/lib/order-view";
import { listOrdersForUser } from "@/lib/orders/manage";

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const page = Math.max(1, Number(new URL(request.url).searchParams.get("page")) || 1);
    // In-progress orders on the page are refreshed from the provider by listOrdersForUser.
    const { orders, totalPages } = await listOrdersForUser(user, { page, limit: 20 });
    return Response.json({ items: orders.map((o) => orderView(o)), page, totalPages });
  } catch (err) {
    return handleAuthError(err);
  }
}
