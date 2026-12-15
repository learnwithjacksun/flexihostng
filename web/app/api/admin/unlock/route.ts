import { z } from "zod";
import { attemptUnlock, isUnlocked, lockAdmin, sendAdminCode } from "@/lib/admin-pass";
import { jsonError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { handleAuthError, requireAdminRole } from "@/lib/current-user";

/** Is the admin session unlocked? Also returns the (masked) address the code goes to. */
export async function GET() {
  try {
    const admin = await requireAdminRole();
    const [name, domain] = admin.email.split("@");
    return Response.json({
      unlocked: await isUnlocked(String(admin._id)),
      sentTo: `${name.slice(0, 2)}${"•".repeat(Math.max(1, name.length - 2))}@${domain}`,
    });
  } catch (err) {
    return handleAuthError(err);
  }
}

/** Email a new 5-digit access code to the signed-in admin. */
export async function PUT() {
  try {
    const admin = await requireAdminRole();
    const result = await sendAdminCode(admin.email);
    if (!result.ok) return Response.json({ error: result.error, retryAfter: result.retryAfter }, { status: 429 });
    return Response.json({ ok: true });
  } catch (err) {
    if (err instanceof Response) return handleAuthError(err);
    console.error("admin code send failed", err);
    return jsonError("Could not send the code. Try again.", 500);
  }
}

const body = z.object({ code: z.string().regex(/^\d{5}$/) });

export async function POST(request: Request) {
  try {
    const admin = await requireAdminRole();
    const parsed = body.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError("Enter the 5-digit code");

    const result = await attemptUnlock(String(admin._id), admin.email, parsed.data.code);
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
