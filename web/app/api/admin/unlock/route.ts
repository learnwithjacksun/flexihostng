import { z } from "zod";
import { attemptUnlock, isDefaultPasscode, isUnlocked, lockAdmin } from "@/lib/admin-pass";
import { jsonError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { handleAuthError, requireAdminRole } from "@/lib/current-user";

/** Is the admin session unlocked, and is the passcode still the default? */
export async function GET() {
  try {
    const admin = await requireAdminRole();
    const unlocked = await isUnlocked(String(admin._id));
    return Response.json({ unlocked, usingDefault: unlocked ? await isDefaultPasscode() : false });
  } catch (err) {
    return handleAuthError(err);
  }
}

const body = z.object({ code: z.string().min(1).max(100) });

export async function POST(request: Request) {
  try {
    const admin = await requireAdminRole();
    const parsed = body.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError("Enter your passcode");

    const result = await attemptUnlock(String(admin._id), parsed.data.code);
    if (!result.ok) {
      if (result.locked) await logAudit(admin.email, "admin.unlock_locked_out");
      return jsonError(result.error, result.locked ? 429 : 401);
    }
    return Response.json({ ok: true });
  } catch (err) {
    return handleAuthError(err);
  }
}

/** Lock the admin area again without signing out. */
export async function DELETE() {
  try {
    await requireAdminRole();
    await lockAdmin();
    return Response.json({ ok: true });
  } catch (err) {
    return handleAuthError(err);
  }
}
