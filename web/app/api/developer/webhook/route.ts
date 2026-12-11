import { z } from "zod";
import { jsonError } from "@/lib/api";
import { handleAuthError, requireSessionUser } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { UnsafeUrlError } from "@/lib/url-guard";
import { ORDER_EVENTS, endpointView, saveEndpoint } from "@/lib/webhooks";
import { WebhookEndpoint } from "@/models/webhook-endpoint";

export async function GET() {
  try {
    const user = await requireSessionUser();
    await connectDB();
    const ep = await WebhookEndpoint.findOne({ userId: user._id }).lean();
    return Response.json({ endpoint: endpointView(ep), events: ORDER_EVENTS });
  } catch (err) {
    return handleAuthError(err);
  }
}

const schema = z.object({
  url: z.string().trim().min(1, "Enter your webhook URL").max(500, "That URL is too long"),
  events: z.array(z.enum(ORDER_EVENTS)).min(1, "Choose at least one event"),
  enabled: z.boolean(),
});

/** Create or update the webhook. A new webhook returns its signing secret once in `secret`. */
export async function PUT(request: Request) {
  try {
    const user = await requireSessionUser();
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Check the webhook settings");
    try {
      const { endpoint, secret } = await saveEndpoint(user._id, parsed.data);
      return Response.json({ endpoint: endpointView(endpoint), secret });
    } catch (err) {
      if (err instanceof UnsafeUrlError) return jsonError(err.message);
      throw err;
    }
  } catch (err) {
    return handleAuthError(err);
  }
}

/** Remove the webhook. Pending deliveries stop (they are marked failed when next picked up). */
export async function DELETE() {
  try {
    const user = await requireSessionUser();
    await connectDB();
    await WebhookEndpoint.deleteOne({ userId: user._id });
    return Response.json({ ok: true });
  } catch (err) {
    return handleAuthError(err);
  }
}
