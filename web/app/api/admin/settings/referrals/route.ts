import { z } from "zod";
import { jsonError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { REFERRAL_TRIGGERS, getReferralSettings, setReferralSettings } from "@/lib/settings";

/** Referral programme: on/off, when the referrer is paid, and the amounts. */
export async function GET() {
  try {
    await requireAdmin();
    return Response.json(await getReferralSettings());
  } catch (err) {
    return handleAuthError(err);
  }
}

const schema = z.object({
  enabled: z.boolean(),
  trigger: z.enum(REFERRAL_TRIGGERS),
  referrerBonusNaira: z.number().min(0).max(100_000, "At most ₦100,000"),
  refereeBonusNaira: z.number().min(0).max(100_000, "At most ₦100,000"),
  minTopupNaira: z.number().min(0).max(10_000_000, "At most ₦10,000,000"),
});

export async function PATCH(request: Request) {
  try {
    const admin = await requireAdmin();
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid referral settings");
    await setReferralSettings(parsed.data);
    await logAudit(admin.email, "settings.referrals", undefined, parsed.data);
    return Response.json(parsed.data);
  } catch (err) {
    return handleAuthError(err);
  }
}
