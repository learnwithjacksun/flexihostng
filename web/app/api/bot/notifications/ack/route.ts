import { z } from "zod";
import { jsonError } from "@/lib/api";
import { isBotRequest } from "@/lib/bot-auth";
import { connectDB } from "@/lib/mongodb";
import { Order } from "@/models/order";

const bodySchema = z.object({ ids: z.array(z.string().regex(/^[a-f0-9]{24}$/)).min(1).max(50) });

export async function POST(request: Request) {
  if (!isBotRequest(request.headers)) return jsonError("Forbidden", 403);
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Bad request");
  await connectDB();
  await Order.updateMany({ _id: { $in: parsed.data.ids } }, { $set: { botNotifiedAt: new Date() } });
  return Response.json({ ok: true });
}
