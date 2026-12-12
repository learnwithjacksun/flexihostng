import { z } from "zod";
import { jsonError } from "@/lib/api";
import { CHANNELS, botChannel } from "@/lib/bot-auth";
import { connectDB } from "@/lib/mongodb";
import { Order } from "@/models/order";

const bodySchema = z.object({ ids: z.array(z.string().regex(/^[a-f0-9]{24}$/)).min(1).max(50) });

export async function POST(request: Request) {
  const channel = botChannel(request.headers);
  if (!channel) return jsonError("Forbidden", 403);
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Bad request");
  await connectDB();
  await Order.updateMany({ _id: { $in: parsed.data.ids } }, { $set: { [CHANNELS[channel].notifiedField]: new Date() } });
  return Response.json({ ok: true });
}
