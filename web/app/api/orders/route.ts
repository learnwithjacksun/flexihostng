import { handleAuthError, requireUser } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { syncOrder } from "@/lib/order-sync";
import { orderView } from "@/lib/order-view";
import { Order } from "@/models/order";

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const page = Math.max(1, Number(new URL(request.url).searchParams.get("page")) || 1);
    await connectDB();

    const [orders, total] = await Promise.all([
      Order.find({ userId: user._id }).sort({ createdAt: -1 }).skip((page - 1) * 20).limit(20),
      Order.countDocuments({ userId: user._id }),
    ]);
    // Refresh in-flight orders so users see up-to-date status without a background job.
    const fresh = await Promise.all(orders.map((o) => (o.status === "active" ? syncOrder(o) : o)));

    return Response.json({
      items: fresh.map((o) => orderView(o)),
      page,
      totalPages: Math.max(1, Math.ceil(total / 20)),
    });
  } catch (err) {
    return handleAuthError(err);
  }
}
