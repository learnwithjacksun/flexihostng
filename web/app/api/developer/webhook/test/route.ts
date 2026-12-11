import { jsonError } from "@/lib/api";
import { handleAuthError, requireSessionUser } from "@/lib/current-user";
import { sendTestEvent } from "@/lib/webhooks";

/** Send a webhook.test event now and report what the endpoint answered. */
export async function POST() {
  try {
    const user = await requireSessionUser();
    const result = await sendTestEvent(user._id);
    if (!result) return jsonError("Set up a webhook first", 404);
    return Response.json(result);
  } catch (err) {
    return handleAuthError(err);
  }
}
