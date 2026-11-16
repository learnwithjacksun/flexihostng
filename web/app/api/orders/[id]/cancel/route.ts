import { jsonError } from "@/lib/api";
import { handleAuthError, requireUser } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { syncOrder } from "@/lib/order-sync";
import { numbersClient } from "@/lib/providers/registry";
import { refundOrder } from "@/lib/wallet";
import { Order } from "@/models/order";
import { Provider } from "@/models/provider";

/** Cancel an active number rental that hasn't received a code yet, then refund. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    await connectDB();
    const order = await Order.findOne({ _id: id, userId: user._id, kind: "numbers" }).catch(() => null);
    if (!order) return jsonError("Order not found", 404);

    const synced = await syncOrder(order); // a code may have just arrived
    if (synced.status !== "active" || !synced.externalId) {
      return jsonError("This order can no longer be cancelled");
    }

    const provider = await Provider.findById(synced.providerId);
    if (!provider) return jsonError("Provider unavailable", 503);
    const ok = await numbersClient(provider).setStatus(synced.externalId, 8);
    if (!ok) return jsonError("The provider did not allow cancelling this number yet. Try again shortly.");

    await refundOrder(synced._id);
    return Response.json({ ok: true });
  } catch (err) {
    return handleAuthError(err);
  }
}
