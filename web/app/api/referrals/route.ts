import { handleAuthError, requireUser } from "@/lib/current-user";
import { describeRules, ensureReferralCode, maskEmail } from "@/lib/referrals";
import { getReferralSettings } from "@/lib/settings";
import { siteUrl } from "@/lib/site";
import { getSiteLinks } from "@/lib/site-links";
import { User } from "@/models/user";

const PAGE = 20;

/** The signed-in user's referral code, share links, the current rules, and the people they invited. */
export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const page = Math.max(1, Number(new URL(request.url).searchParams.get("page")) || 1);
    const [settings, code] = await Promise.all([getReferralSettings(), ensureReferralCode(user._id)]);

    // Earned from one person = the fixed reward plus any % commission.
    const earnedFrom = { $add: [{ $ifNull: ["$referralRewardKobo", 0] }, { $ifNull: ["$referralCommissionKobo", 0] }] };
    const [invited, total, earned, partner] = await Promise.all([
      User.find({ referredBy: user._id }, { email: 1, createdAt: 1, referralRewardedAt: 1, referralRewardKobo: 1, referralCommissionKobo: 1 })
        .sort({ createdAt: -1 })
        .skip((page - 1) * PAGE)
        .limit(PAGE)
        .lean(),
      User.countDocuments({ referredBy: user._id }),
      User.aggregate<{ paid: number; kobo: number }>([
        { $match: { referredBy: user._id } },
        { $project: { earned: earnedFrom } },
        { $match: { earned: { $gt: 0 } } },
        { $group: { _id: null, paid: { $sum: 1 }, kobo: { $sum: "$earned" } } },
      ]),
      User.findById(user._id, {
        partner: 1,
        partnerCommissionPercent: 1,
        partnerTopupBonusPercent: 1,
        partnerLockedBonusNaira: 1,
        partnerUnlockTargetNaira: 1,
      }).lean(),
    ]);

    const { bots } = await getSiteLinks();
    const tg = bots.telegram;
    const wa = bots.whatsapp;
    return Response.json({
      enabled: settings.enabled,
      code,
      links: {
        web: `${siteUrl()}/?ref=${code}`,
        telegram: tg ? `${tg}?start=${code}` : null,
        whatsapp: wa ? `${wa}?text=${encodeURIComponent(`Hi! My referral code is ${code}`)}` : null,
      },
      rules: describeRules(settings, partner),
      stats: { invited: total, paid: earned[0]?.paid ?? 0, earnedKobo: earned[0]?.kobo ?? 0 },
      items: invited.map((u) => {
        const rewardKobo = (u.referralRewardKobo ?? 0) + (u.referralCommissionKobo ?? 0);
        return {
          email: maskEmail(u.email),
          joinedAt: u.createdAt,
          // earned: anything paid (fixed reward or commission); settled: closed without payment (e.g. the referrer was suspended); else pending.
          status: rewardKobo > 0 ? "earned" : u.referralRewardedAt ? "settled" : "pending",
          rewardKobo,
        };
      }),
      page,
      totalPages: Math.max(1, Math.ceil(total / PAGE)),
    });
  } catch (err) {
    return handleAuthError(err);
  }
}
