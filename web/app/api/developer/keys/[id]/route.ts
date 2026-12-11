import { isValidObjectId } from "mongoose";
import { jsonError } from "@/lib/api";
import { handleAuthError, requireSessionUser } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { ApiKey } from "@/models/api-key";

/** Revoke one of the user's keys. It stops working immediately. */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSessionUser();
    const { id } = await params;
    if (!isValidObjectId(id)) return jsonError("Key not found", 404);
    await connectDB();
    const res = await ApiKey.updateOne({ _id: id, userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
    if (!res.modifiedCount) return jsonError("Key not found", 404);
    return Response.json({ ok: true });
  } catch (err) {
    return handleAuthError(err);
  }
}
