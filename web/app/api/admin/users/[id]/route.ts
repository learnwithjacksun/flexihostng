import { z } from "zod";
import { jsonError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { ApiKey } from "@/models/api-key";
import { Order } from "@/models/order";
import { Transaction } from "@/models/transaction";
import { User } from "@/models/user";
import { WebhookEndpoint } from "@/models/webhook-endpoint";

type Ctx = { params: Promise<{ id: string }> };

/** User detail: profile plus aggregate stats. Orders/transactions use the filtered list APIs. */
export async function GET(_req: Request, { params }: Ctx) {
  try {
    await requireAdmin();
    await connectDB();
    const { id } = await params;
    const user = await User.findById(id).catch(() => null);
    if (!user) return jsonError("User not found", 404);

    const [topups, spent, orderCount, activeKeys, webhook, referrer, invited] = await Promise.all([
      Transaction.aggregate([
        { $match: { userId: user._id, type: "topup", status: "success" } },
        { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } },
      ]),
      Order.aggregate([
        { $match: { userId: user._id, refunded: false, status: { $in: ["active", "completed", "review"] } } },
        { $group: { _id: null, total: { $sum: "$price" } } },
      ]),
      Order.countDocuments({ userId: user._id }),
      ApiKey.countDocuments({ userId: user._id, revokedAt: null }),
      WebhookEndpoint.findOne({ userId: user._id }).select("url enabled disabledReason lastSuccessAt").lean(),
      user.referredBy ? User.findById(user.referredBy, { email: 1 }).lean() : null,
      User.countDocuments({ referredBy: user._id }),
    ]);
    const commission = await Transaction.aggregate<{ total: number }>([
      { $match: { userId: user._id, type: "referral", reference: /^COM-/ } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]);

    return Response.json({
      user: {
        id: String(user._id),
        email: user.email,
        phone: user.phone ?? null,
        balance: user.balance ?? 0,
        role: user.role,
        suspended: !!user.suspended,
        createdAt: (user as unknown as { createdAt: Date }).createdAt,
      },
      referral: {
        code: user.referralCode ?? null,
        referredBy: referrer ? { id: String(referrer._id), email: referrer.email } : null,
        rewardKobo: user.referralRewardedAt ? (user.referralRewardKobo ?? 0) : null,
        invited,
        // Partner (influencer) rates for people this user invites; null = the defaults.
        partnerCommissionPercent: user.partnerCommissionPercent ?? null,
        partnerTopupBonusPercent: user.partnerTopupBonusPercent ?? null,
        commissionEarnedKobo: commission[0]?.total ?? 0,
      },
      api: {
        enabled: user.apiEnabled !== false,
        activeKeys,
        webhook: webhook
          ? { url: webhook.url, enabled: webhook.enabled, disabledReason: webhook.disabledReason ?? null, lastSuccessAt: webhook.lastSuccessAt ?? null }
          : null,
      },
      stats: {
        totalTopups: topups[0]?.total ?? 0,
        topupCount: topups[0]?.count ?? 0,
        totalSpent: spent[0]?.total ?? 0,
        orderCount,
      },
    });
  } catch (err) {
    return handleAuthError(err);
  }
}

const patchBody = z.object({
  role: z.enum(["user", "admin"]).optional(),
  suspended: z.boolean().optional(),
  apiEnabled: z.boolean().optional(),
  // null clears the partner rate, so the default applies again.
  partnerCommissionPercent: z.number().min(0).max(50).nullable().optional(),
  partnerTopupBonusPercent: z.number().min(0).max(100).nullable().optional(),
});

export async function PATCH(request: Request, { params }: Ctx) {
  try {
    const admin = await requireAdmin();
    const parsed = patchBody.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError("Invalid request");
    await connectDB();
    const { id } = await params;

    // An admin can't lock themselves out.
    if (String(admin._id) === id && (parsed.data.role === "user" || parsed.data.suspended === true)) {
      return jsonError("You can't demote or suspend your own account");
    }

    const { partnerCommissionPercent, partnerTopupBonusPercent, ...rest } = parsed.data;
    const $set: Record<string, unknown> = { ...rest };
    const $unset: Record<string, 1> = {};
    for (const [k, v] of [["partnerCommissionPercent", partnerCommissionPercent], ["partnerTopupBonusPercent", partnerTopupBonusPercent]] as const) {
      if (v === null) $unset[k] = 1;
      else if (v !== undefined) $set[k] = v;
    }
    const user = await User.findByIdAndUpdate(id, { $set, ...(Object.keys($unset).length ? { $unset } : {}) }, { new: true }).catch(() => null);
    if (!user) return jsonError("User not found", 404);

    if (parsed.data.role) await logAudit(admin.email, `user.role_${parsed.data.role}`, user.email);
    if (parsed.data.suspended !== undefined) {
      await logAudit(admin.email, parsed.data.suspended ? "user.suspend" : "user.unsuspend", user.email);
    }
    if (partnerCommissionPercent !== undefined || partnerTopupBonusPercent !== undefined) {
      await logAudit(admin.email, "user.partner_rates", user.email, { partnerCommissionPercent, partnerTopupBonusPercent });
    }
    if (parsed.data.apiEnabled !== undefined) {
      await logAudit(admin.email, parsed.data.apiEnabled ? "user.api_on" : "user.api_off", user.email);
    }
    return Response.json({ ok: true });
  } catch (err) {
    return handleAuthError(err);
  }
}
