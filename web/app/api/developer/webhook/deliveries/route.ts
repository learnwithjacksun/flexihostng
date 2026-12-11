import { handleAuthError, requireSessionUser } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { deliveryView } from "@/lib/webhooks";
import { WebhookDelivery } from "@/models/webhook-delivery";

/** The 50 most recent deliveries (kept for 30 days). */
export async function GET() {
  try {
    const user = await requireSessionUser();
    await connectDB();
    const rows = await WebhookDelivery.find({ userId: user._id }).sort({ createdAt: -1 }).limit(50).lean();
    return Response.json({ items: rows.map(deliveryView) });
  } catch (err) {
    return handleAuthError(err);
  }
}
