import { isValidObjectId } from "mongoose";
import { jsonError } from "@/lib/api";
import { handleAuthError, requireSessionUser } from "@/lib/current-user";
import { resendDelivery } from "@/lib/webhooks";

/** Send a past event again now. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSessionUser();
    const { id } = await params;
    if (!isValidObjectId(id)) return jsonError("Delivery not found", 404);
    const result = await resendDelivery(user._id, id);
    if (!result) return jsonError("Delivery not found, or it is being sent right now", 404);
    return Response.json(result);
  } catch (err) {
    return handleAuthError(err);
  }
}
