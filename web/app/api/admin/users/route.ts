import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { User } from "@/models/user";

const PAGE = 30;
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function GET(request: Request) {
  try {
    await requireAdmin();
    await connectDB();
    const sp = new URL(request.url).searchParams;
    const page = Math.max(1, Number(sp.get("page")) || 1);
    const search = sp.get("search")?.trim().toLowerCase();
    const filter: Record<string, unknown> = {};
    if (search) filter.$or = [{ email: { $regex: escapeRegex(search) } }, { phone: { $regex: escapeRegex(search) } }];
    if (sp.get("role")) filter.role = sp.get("role");
    if (sp.get("status") === "suspended") filter.suspended = true;
    if (sp.get("status") === "active") filter.suspended = { $ne: true };
    if (sp.get("partner") === "true") filter.partner = true;
    const sort: Record<string, 1 | -1> =
      sp.get("sort") === "balance" ? { balance: -1 } : sp.get("sort") === "oldest" ? { createdAt: 1 } : { createdAt: -1 };

    const [users, total] = await Promise.all([
      User.find(filter).sort(sort).skip((page - 1) * PAGE).limit(PAGE).lean(),
      User.countDocuments(filter),
    ]);
    return Response.json({
      items: users.map((u) => ({
        id: String(u._id),
        email: u.email,
        phone: u.phone ?? null,
        balance: u.balance ?? 0,
        role: u.role ?? "user",
        suspended: !!u.suspended,
        partner: !!u.partner,
        createdAt: u.createdAt,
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
