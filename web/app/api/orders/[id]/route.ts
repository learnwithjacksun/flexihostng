import { handleAuthError, requireUser } from "@/lib/current-user";
import { orderView } from "@/lib/order-view";
import { getOrderForUser } from "@/lib/orders/manage";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const order = await getOrderForUser(user, id);
    return Response.json({ order: orderView(order, { withSecret: true }) });
  } catch (err) {
    return handleAuthError(err);
  }
}
