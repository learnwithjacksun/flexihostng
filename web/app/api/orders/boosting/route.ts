import { headers } from "next/headers";
import { z } from "zod";
import { jsonError } from "@/lib/api";
import { CHANNELS, botChannel } from "@/lib/bot-auth";
import { handleAuthError, requireUser } from "@/lib/current-user";
import { buyBoost } from "@/lib/orders/purchase";

const bodySchema = z.object({
  serviceId: z.string().min(1),
  link: z.string().trim().min(3).max(500),
  quantity: z.number().int().min(1).max(100_000_000),
});

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError("Check the link and quantity and try again");
    const channel = botChannel(await headers());
    const source = channel ? CHANNELS[channel].source : "web";
    const { order } = await buyBoost(user, parsed.data, { source });
    return Response.json({ orderId: String(order._id) });
  } catch (err) {
    return handleAuthError(err);
  }
}
