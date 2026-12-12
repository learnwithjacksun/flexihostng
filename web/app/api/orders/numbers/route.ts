import { headers } from "next/headers";
import { z } from "zod";
import { jsonError } from "@/lib/api";
import { CHANNELS, botChannel } from "@/lib/bot-auth";
import { handleAuthError, requireUser } from "@/lib/current-user";
import { buyNumber } from "@/lib/orders/purchase";

const bodySchema = z.object({
  service: z.string().trim().min(1).max(50),
  country: z.string().trim().min(1).max(50),
  serviceName: z.string().trim().max(100).optional(),
  countryName: z.string().trim().max(100).optional(),
});

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError("Pick a service and country");
    const channel = botChannel(await headers());
    const source = channel ? CHANNELS[channel].source : "web";
    const { order } = await buyNumber(user, parsed.data, { source });
    return Response.json({ orderId: String(order._id) });
  } catch (err) {
    return handleAuthError(err);
  }
}
