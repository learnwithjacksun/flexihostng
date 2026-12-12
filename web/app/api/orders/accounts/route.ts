import { headers } from "next/headers";
import { z } from "zod";
import { jsonError } from "@/lib/api";
import { CHANNELS, botChannel } from "@/lib/bot-auth";
import { handleAuthError, requireUser } from "@/lib/current-user";
import { buyAccounts } from "@/lib/orders/purchase";

const bodySchema = z.object({
  slug: z.string().trim().min(1).max(200),
  quantity: z.number().int().min(1).max(100),
});

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError("Pick an account and quantity");
    const channel = botChannel(await headers());
    const source = channel ? CHANNELS[channel].source : "web";
    const { order } = await buyAccounts(user, parsed.data, { source });
    return Response.json({ orderId: String(order._id) });
  } catch (err) {
    return handleAuthError(err);
  }
}
