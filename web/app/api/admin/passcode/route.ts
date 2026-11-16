import { z } from "zod";
import { attemptUnlock, setPasscode, verifyCurrentPasscode } from "@/lib/admin-pass";
import { jsonError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { handleAuthError, requireAdmin } from "@/lib/current-user";

const body = z.object({
  current: z.string().min(1).max(100),
  next: z.string().regex(/^\d{5}$/, "The new passcode must be exactly 5 digits"),
});

export async function PATCH(request: Request) {
  try {
    const admin = await requireAdmin(); // must already be unlocked
    const parsed = body.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Check the values and try again");
    const { current, next } = parsed.data;

    if (!(await verifyCurrentPasscode(current))) return jsonError("Your current passcode is incorrect", 401);
    if (next === current) return jsonError("The new passcode must be different");

    await setPasscode(next);
    await logAudit(admin.email, "admin.passcode_changed"); // never logs the code itself
    // Changing it signs out every other unlocked session; unlock this one again.
    await attemptUnlock(String(admin._id), next);
    return Response.json({ ok: true });
  } catch (err) {
    return handleAuthError(err);
  }
}
