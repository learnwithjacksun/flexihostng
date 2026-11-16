import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { Transaction } from "@/models/transaction";
import { User } from "@/models/user";

const PAGE = 30;
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function GET(request: Request) {
  try {
    await requireAdmin();
    await connectDB();
    const sp = new URL(request.url).searchParams;
    const page = Math.max(1, Number(sp.get("page")) || 1);

    const filter: Record<string, unknown> = {};
    for (const key of ["type", "status", "gateway"] as const) {
      if (sp.get(key)) filter[key] = sp.get(key);
    }
    if (sp.get("userId")) filter.userId = sp.get("userId");
    const from = sp.get("from") ? new Date(sp.get("from")!) : null;
    const to = sp.get("to") ? new Date(sp.get("to")!) : null;
    if (from && !isNaN(+from)) filter.createdAt = { ...(filter.createdAt as object), $gte: from };
    if (to && !isNaN(+to)) filter.createdAt = { ...(filter.createdAt as object), $lte: new Date(+to + 24 * 60 * 60 * 1000 - 1) };

    // Search by reference or by the user's email.
    const search = sp.get("search")?.trim();
    if (search) {
      const rx = { $regex: escapeRegex(search), $options: "i" };
      const matchedUsers = await User.find({ email: rx }).select("_id").limit(100).lean();
      filter.$or = [{ reference: rx }, { userId: { $in: matchedUsers.map((u) => u._id) } }];
    }

    const [items, total] = await Promise.all([
      Transaction.find(filter).sort({ createdAt: -1 }).skip((page - 1) * PAGE).limit(PAGE).lean(),
      Transaction.countDocuments(filter),
    ]);
    const emails = new Map(
      (await User.find({ _id: { $in: items.map((t) => t.userId) } }).select("email").lean()).map((u) => [
        String(u._id),
        u.email,
      ]),
    );

    return Response.json({
      items: items.map((t) => ({
        id: String(t._id),
        type: t.type,
        status: t.status,
        amount: t.amount,
        gateway: t.gateway ?? null,
        reference: t.reference,
        description: t.description ?? null,
        user: emails.get(String(t.userId)) ?? "?",
        createdAt: t.createdAt,
      })),
      page,
      pageSize: PAGE,
      total,
      totalPages: Math.max(1, Math.ceil(total / PAGE)),
    });
  } catch (err) {
    return handleAuthError(err);
  }
}
