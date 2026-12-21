import { z } from "zod";
import { jsonError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { COMMISSION_BASES, REFERRAL_TRIGGERS, UNLOCK_BASES, getReferralSettings, setReferralSettings } from "@/lib/settings";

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
  commissionPercent: z.number().min(0).max(50, "Commission is at most 50%"),
  commissionBasis: z.enum(COMMISSION_BASES),
  commissionDays: z.number().int().min(0).max(3650, "At most 3,650 days"),
  commissionCapNaira: z.number().min(0).max(10_000_000, "At most ₦10,000,000"),
  firstTopupBonusPercent: z.number().min(0).max(100, "The first top-up bonus is at most 100%"),
  firstTopupBonusCapNaira: z.number().min(0).max(10_000_000, "At most ₦10,000,000"),
  influencerBonusNaira: z.number().min(0).max(1_000_000, "The influencer bonus is at most ₦1,000,000"),
  influencerUnlockNaira: z.number().min(0).max(100_000_000, "The unlock target is at most ₦100,000,000"),
  unlockBasis: z.enum(UNLOCK_BASES),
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
