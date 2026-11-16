import { jsonError } from "@/lib/api";
import { handleAuthError, requireUser } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { syncOrder } from "@/lib/order-sync";
import { orderView } from "@/lib/order-view";
import { Order } from "@/models/order";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    await connectDB();
    const order = await Order.findOne({ _id: id, userId: user._id }).catch(() => null);
    if (!order) return jsonError("Order not found", 404);
    const fresh = await syncOrder(order);
    return Response.json({ order: orderView(fresh, { withSecret: true }) });
  } catch (err) {
    return handleAuthError(err);
  }
}
