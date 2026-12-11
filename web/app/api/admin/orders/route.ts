import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { Order } from "@/models/order";
import { User } from "@/models/user";

export async function GET(request: Request) {
  try {
    await requireAdmin();
    await connectDB();
    const sp = new URL(request.url).searchParams;
    const page = Math.max(1, Number(sp.get("page")) || 1);
    const filter: Record<string, unknown> = {};
    for (const key of ["status", "kind", "userId"] as const) if (sp.get(key)) filter[key] = sp.get(key);
    const from = sp.get("from") ? new Date(sp.get("from")!) : null;
    const to = sp.get("to") ? new Date(sp.get("to")!) : null;
    const range: Record<string, Date> = {};
    if (from && !isNaN(+from)) range.$gte = from;
    if (to && !isNaN(+to)) range.$lte = new Date(+to + 24 * 60 * 60 * 1000 - 1);
    if (Object.keys(range).length) filter.createdAt = range;
    const search = sp.get("search")?.trim();
    if (search) {
      const rx = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
      const matched = await User.find({ email: rx }).select("_id").limit(100).lean();
      filter.$or = [{ reference: rx }, { title: rx }, { userId: { $in: matched.map((u) => u._id) } }];
    }
    const [orders, total] = await Promise.all([
      Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * 30).limit(30).lean(),
      Order.countDocuments(filter),
    ]);
    const users = await User.find({ _id: { $in: orders.map((o) => o.userId) } }).select("email").lean();
    const email = new Map(users.map((u) => [String(u._id), u.email]));
    return Response.json({
      items: orders.map((o) => ({
        id: String(o._id),
        reference: o.reference,
        kind: o.kind,
        source: o.source ?? "web",
        title: o.title,
        price: o.price,
        status: o.status,
        refunded: o.refunded,
        error: o.error ?? null,
        user: email.get(String(o.userId)) ?? "?",
        createdAt: o.createdAt,
      })),
      page,
      pageSize: 30,
      total,
      totalPages: Math.max(1, Math.ceil(total / 30)),
    });
  } catch (err) {
    return handleAuthError(err);
  }
}
