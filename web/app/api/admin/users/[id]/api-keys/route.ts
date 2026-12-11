import { isValidObjectId } from "mongoose";
import { jsonError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { ApiKey } from "@/models/api-key";
import { User } from "@/models/user";

/** Revoke every active API key of a user (e.g. a leaked key). They stop working immediately. */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;
    if (!isValidObjectId(id)) return jsonError("User not found", 404);
    await connectDB();
    const user = await User.findById(id);
    if (!user) return jsonError("User not found", 404);
    const res = await ApiKey.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
    await logAudit(admin.email, "user.api_keys_revoked", user.email, { count: res.modifiedCount });
    return Response.json({ ok: true, revoked: res.modifiedCount });
  } catch (err) {
    return handleAuthError(err);
  }
}
