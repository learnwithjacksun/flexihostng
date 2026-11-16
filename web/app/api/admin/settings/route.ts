import { z } from "zod";
import { jsonError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { getTopupLimits } from "@/lib/settings";
import { Setting } from "@/models/setting";

export async function GET() {
  try {
    await requireAdmin();
    return Response.json(await getTopupLimits());
  } catch (err) {
    return handleAuthError(err);
  }
}

const body = z
  .object({
    min: z.number().int().min(100).max(10_000_000),
    max: z.number().int().min(100).max(100_000_000),
  })
  .refine((v) => v.max >= v.min, "Maximum must be at least the minimum");

export async function PATCH(request: Request) {
  try {
    const admin = await requireAdmin();
    const parsed = body.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid limits");
    await connectDB();
    await Promise.all([
      Setting.updateOne({ key: "minTopupNaira" }, { $set: { value: parsed.data.min } }, { upsert: true }),
      Setting.updateOne({ key: "maxTopupNaira" }, { $set: { value: parsed.data.max } }, { upsert: true }),
    ]);
    await logAudit(admin.email, "settings.topup_limits", undefined, parsed.data);
    return Response.json({ ok: true });
  } catch (err) {
    return handleAuthError(err);
  }
}
