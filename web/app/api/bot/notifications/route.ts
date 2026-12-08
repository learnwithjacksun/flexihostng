import { jsonError } from "@/lib/api";
import { isBotRequest } from "@/lib/bot-auth";
import { connectDB } from "@/lib/mongodb";
import { syncOrder } from "@/lib/order-sync";
import { Order } from "@/models/order";
import { User } from "@/models/user";

const WINDOW_MS = 60 * 60 * 1000;

/** Number orders of linked users that now have an outcome the user hasn't been told about. */
export async function GET(request: Request) {
  if (!isBotRequest(request.headers)) return jsonError("Forbidden", 403);
  await connectDB();

  const users = await User.find({ telegramId: { $exists: true }, suspended: { $ne: true } })
    .select("telegramId")
    .lean();
  const chats = new Map(users.map((u) => [String(u._id), u.telegramId!]));

  const orders = await Order.find({
    userId: { $in: users.map((u) => u._id) },
    kind: "numbers",
    createdAt: { $gt: new Date(Date.now() - WINDOW_MS) },
    status: { $in: ["active", "completed", "refunded"] },
    botNotifiedAt: { $exists: false },
  })
    .sort({ createdAt: 1 })
    .limit(50);

  const fresh = await Promise.all(orders.map((o) => (o.status === "active" ? syncOrder(o) : o)));

  const items = fresh.flatMap((o) => {
    const meta = (o.meta ?? {}) as { phone?: string; code?: string };
    const done = (o.status === "completed" && meta.code) || (o.status === "refunded" && meta.phone);
    if (!done) return [];
    return [
      {
        id: String(o._id),
        telegramId: chats.get(String(o.userId))!,
        title: o.title,
        status: o.status,
        phone: meta.phone ?? null,
        code: meta.code ?? null,
      },
    ];
  });
  return Response.json({ items });
}
