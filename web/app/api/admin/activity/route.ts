import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { AuditLog } from "@/models/audit-log";

const PAGE = 40;

export async function GET(request: Request) {
  try {
    await requireAdmin();
    await connectDB();
    const sp = new URL(request.url).searchParams;
    const page = Math.max(1, Number(sp.get("page")) || 1);
    const filter: Record<string, unknown> = {};
    const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (sp.get("action")) filter.action = { $regex: `^${esc(sp.get("action")!)}` };
    if (sp.get("search")) {
      const rx = { $regex: esc(sp.get("search")!.trim()), $options: "i" };
      filter.$or = [{ adminEmail: rx }, { target: rx }, { action: rx }];
    }
    const from = sp.get("from") ? new Date(sp.get("from")!) : null;
    const to = sp.get("to") ? new Date(sp.get("to")!) : null;
    const range: Record<string, Date> = {};
    if (from && !isNaN(+from)) range.$gte = from;
    if (to && !isNaN(+to)) range.$lte = new Date(+to + 24 * 60 * 60 * 1000 - 1);
    if (Object.keys(range).length) filter.createdAt = range;
    const [items, total] = await Promise.all([
      AuditLog.find(filter).sort({ createdAt: -1 }).skip((page - 1) * PAGE).limit(PAGE).lean(),
      AuditLog.countDocuments(filter),
    ]);
    return Response.json({
      items: items.map((a) => ({
        id: String(a._id),
        admin: a.adminEmail,
        action: a.action,
        target: a.target ?? null,
        meta: a.meta ?? null,
        createdAt: a.createdAt,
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
