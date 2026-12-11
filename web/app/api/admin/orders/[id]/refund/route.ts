import { jsonError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { refundOrder } from "@/lib/wallet";

/** Manual refund, used to settle orders stuck in review. Idempotent. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdmin();
    await connectDB();
    const { id } = await params;
    const done = await refundOrder(id, undefined, { reason: "admin" }).catch(() => false);
    if (!done) return jsonError("Already refunded or order not found");
    await logAudit(admin.email, "order.refund", id);
    return Response.json({ ok: true });
  } catch (err) {
    return handleAuthError(err);
  }
}
