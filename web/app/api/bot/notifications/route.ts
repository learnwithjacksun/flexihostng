import { jsonError } from "@/lib/api";
import { CHANNELS, botChannel } from "@/lib/bot-auth";
import { connectDB } from "@/lib/mongodb";
import { syncOrder } from "@/lib/order-sync";
import { Order } from "@/models/order";
import { User } from "@/models/user";

const WINDOW_MS = 60 * 60 * 1000;

/**
 * Number orders of users linked to the calling bot's app that now have an outcome the user hasn't
 * been told about on that app. Each app keeps its own "notified" field, so a user linked on both gets both.
 */
export async function GET(request: Request) {
  const channel = botChannel(request.headers);
  if (!channel) return jsonError("Forbidden", 403);
  const { idField, notifiedField } = CHANNELS[channel];
  await connectDB();

  const users = await User.find({ [idField]: { $exists: true }, suspended: { $ne: true } })
    .select(idField)
    .lean();
  const chats = new Map(users.map((u) => [String(u._id), u[idField]!]));

  const orders = await Order.find({
    userId: { $in: users.map((u) => u._id) },
    kind: "numbers",
    createdAt: { $gt: new Date(Date.now() - WINDOW_MS) },
    status: { $in: ["active", "completed", "refunded"] },
    [notifiedField]: { $exists: false },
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
        chatId: chats.get(String(o.userId))!,
        // Older Telegram bot builds read this name.
        ...(channel === "telegram" && { telegramId: chats.get(String(o.userId))! }),
        title: o.title,
        status: o.status,
        phone: meta.phone ?? null,
        code: meta.code ?? null,
      },
    ];
  });
  return Response.json({ items });
}
