import { randomInt } from "node:crypto";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { getReferralSettings, type ReferralSettings, type ReferralTrigger } from "@/lib/settings";
import { Order } from "@/models/order";
import { Transaction } from "@/models/transaction";
import { User } from "@/models/user";

/**
 * Referrals. Rules that always hold:
 * - only a brand-new account can be referred (referredBy is only set when the account is inserted),
 * - nobody can refer themselves (a new account has no code yet),
 * - a suspended referrer earns nothing,
 * - each referred user pays the fixed reward at most once (claim + credit in one DB transaction, unique REF-<id> reference),
 * - % commission is paid at most once per top-up or order (unique COM-T-/COM-O-<reference>), within the admin's days and cap,
 * - the invited person's % bonus is paid at most once, on their first top-up (claim + unique REFTOPUP-<id>).
 */

/** No 0/O, 1/I/L: easy to read out and type. */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 7;

export function generateReferralCode() {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) code += ALPHABET[randomInt(ALPHABET.length)];
  return code;
}

/** What a user typed or a link carried, cleaned up. Null if it can't be a code. */
export function normalizeReferralCode(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const code = input.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  return /^[A-Z0-9]{5,12}$/.test(code) ? code : null;
}

/** jo***@gmail.com: enough for the referrer to recognise someone, without exposing the address. */
export function maskEmail(email: string) {
  const [name, domain] = email.split("@");
  if (!domain) return "***";
  return `${name.slice(0, Math.min(2, name.length))}***@${domain}`;
}

/** Does this event pay the referrer under the current settings? */
export function shouldPay(s: ReferralSettings, event: ReferralTrigger, topupKobo?: number) {
  if (!s.enabled || s.referrerBonusNaira <= 0 || event !== s.trigger) return false;
  if (event === "topup") return (topupKobo ?? 0) >= Math.round(s.minTopupNaira * 100);
  return true;
}

const naira = (n: number) => `₦${n.toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
const pct = (n: number) => `${n.toLocaleString("en-NG", { maximumFractionDigits: 2 })}%`;

/** A referrer's partner (influencer) rates, set on their admin page. Unset = the defaults. */
export type PartnerRates = { partnerCommissionPercent?: number | null; partnerTopupBonusPercent?: number | null };

/** The % rates that apply to people this referrer invites. */
export function ratesFor(s: ReferralSettings, referrer?: PartnerRates | null) {
  const pick = (v: number | null | undefined, d: number) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : d);
  return {
    commissionPercent: pick(referrer?.partnerCommissionPercent, s.commissionPercent),
    topupBonusPercent: pick(referrer?.partnerTopupBonusPercent, s.firstTopupBonusPercent),
  };
}

/** `percent` of `kobo`, rounded down, and never more than `capKobo` when a cap is set (0 = none). */
export function percentOf(kobo: number, percent: number, capKobo = 0) {
  if (!(kobo > 0) || !(percent > 0)) return 0;
  const v = Math.floor((kobo * percent) / 100);
  return capKobo > 0 ? Math.min(v, capKobo) : v;
}

/** The rules in plain words, for the referrals page and the bots. Pass the referrer to show their partner rates. */
export function describeRules(s: ReferralSettings, referrer?: PartnerRates | null) {
  const r = ratesFor(s, referrer);
  const when =
    s.trigger === "signup"
      ? "sign up"
      : s.trigger === "topup"
        ? s.minTopupNaira > 0
          ? `top up ${naira(s.minTopupNaira)} or more`
          : "make their first top-up"
        : "make their first purchase";

  const fixed = s.referrerBonusNaira > 0 ? `Earn ${naira(s.referrerBonusNaira)} for each person you invite, once they ${when}.` : "";
  let commission = "";
  if (r.commissionPercent > 0) {
    const what = s.commissionBasis === "topup" ? "every top-up they make" : "everything they buy";
    const limits = [
      s.commissionDays > 0 ? `for their first ${s.commissionDays} days` : "",
      s.commissionCapNaira > 0 ? `up to ${naira(s.commissionCapNaira)} per person` : "",
    ].filter(Boolean);
    commission = `${fixed ? "Plus" : "Earn"} ${pct(r.commissionPercent)} of ${what}${limits.length ? `, ${limits.join(", ")}` : ""}.`;
  }

  const gifts = [
    s.refereeBonusNaira > 0 ? `an extra ${naira(s.refereeBonusNaira)} welcome bonus` : "",
    r.topupBonusPercent > 0
      ? `${pct(r.topupBonusPercent)} extra on their first top-up${s.firstTopupBonusCapNaira > 0 ? ` (up to ${naira(s.firstTopupBonusCapNaira)})` : ""}`
      : "",
  ].filter(Boolean);

  return {
    referrer: [fixed, commission].filter(Boolean).join(" ") || "Share your code with friends so they can sign up.",
    referee: gifts.length ? `People who sign up with your code get ${gifts.join(" and ")}.` : null,
  };
}

/** The user's code, created (and stored) the first time it's needed. */
export async function ensureReferralCode(userId: mongoose.Types.ObjectId | string): Promise<string> {
  await connectDB();
  const existing = await User.findById(userId, { referralCode: 1 }).lean();
  if (existing?.referralCode) return existing.referralCode;
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      await User.updateOne({ _id: userId, referralCode: { $exists: false } }, { $set: { referralCode: generateReferralCode() } });
      break;
    } catch (err) {
      if ((err as { code?: number })?.code !== 11000) throw err; // someone else has that code: try another
    }
  }
  const fresh = await User.findById(userId, { referralCode: 1 }).lean();
  if (!fresh?.referralCode) throw new Error("Could not create a referral code");
  return fresh.referralCode;
}

/** The referrer for a code, or null (unknown code, or a suspended referrer). */
export async function resolveReferrer(ref: unknown) {
  const code = normalizeReferralCode(ref);
  if (!code) return null;
  await connectDB();
  const referrer = await User.findOne({ referralCode: code }, { _id: 1, suspended: 1 }).lean();
  return referrer && !referrer.suspended ? referrer : null;
}

/**
 * Pay the referrer of `refereeId` if `event` is the admin's chosen trigger. Safe to call from every
 * sign-up, top-up and purchase: it pays at most once per referred user, and never throws.
 */
export async function rewardReferrer(
  refereeId: mongoose.Types.ObjectId | string,
  event: ReferralTrigger,
  opts: { topupKobo?: number } = {},
): Promise<boolean> {
  try {
    const s = await getReferralSettings();
    if (!shouldPay(s, event, opts.topupKobo)) return false;
    const kobo = Math.round(s.referrerBonusNaira * 100);
    await connectDB();

    const session = await mongoose.startSession();
    let paid = false;
    try {
      await session.withTransaction(async () => {
        paid = false;
        // The claim: only one call can flip this, so only one can pay.
        const referee = await User.findOneAndUpdate(
          { _id: refereeId, referredBy: { $exists: true, $ne: null }, referralRewardedAt: { $exists: false } },
          { $set: { referralRewardedAt: new Date(), referralRewardKobo: kobo } },
          { session, new: true },
        );
        if (!referee) return;
        const referrer = await User.findById(referee.referredBy, { suspended: 1 }, { session });
        if (!referrer || referrer.suspended) {
          // Settled with nothing paid, so a later event doesn't pay either.
          await User.updateOne({ _id: referee._id }, { $set: { referralRewardKobo: 0 } }, { session });
          return;
        }
        await Transaction.create(
          [
            {
              userId: referrer._id,
              type: "referral",
              status: "success",
              amount: kobo,
              reference: `REF-${referee._id}`,
              description: `Referral reward: ${maskEmail(referee.email)}`,
              meta: { refereeId: String(referee._id), event },
            },
          ],
          { session },
        );
        await User.updateOne({ _id: referrer._id }, { $inc: { balance: kobo } }, { session });
        paid = true;
      });
    } finally {
      await session.endSession();
    }
    return paid;
  } catch (err) {
    console.error("[referrals] reward failed", err);
    return false;
  }
}

const DAY = 24 * 60 * 60 * 1000;
const isDuplicate = (err: unknown) => (err as { code?: number })?.code === 11000;

/**
 * Pay the referrer `percent` of `amountKobo` the invited person just topped up or spent. At most once per
 * `sourceRef` (the top-up or order reference), within the admin's days and per-person cap. Never throws.
 */
export async function payCommission(
  refereeId: mongoose.Types.ObjectId | string,
  basis: ReferralSettings["commissionBasis"],
  amountKobo: number,
  sourceRef: string,
): Promise<number> {
  try {
    const s = await getReferralSettings();
    if (!s.enabled || s.commissionBasis !== basis || !(amountKobo > 0)) return 0;
    await connectDB();
    const capKobo = Math.round(s.commissionCapNaira * 100);

    const session = await mongoose.startSession();
    let paid = 0;
    try {
      await session.withTransaction(async () => {
        paid = 0;
        const referee = await User.findById(refereeId, { email: 1, referredBy: 1, createdAt: 1, referralCommissionKobo: 1 }, { session });
        if (!referee?.referredBy) return;
        const joined = (referee as unknown as { createdAt?: Date }).createdAt;
        if (s.commissionDays > 0 && (!joined || Date.now() > joined.getTime() + s.commissionDays * DAY)) return;
        const referrer = await User.findById(referee.referredBy, { suspended: 1, partnerCommissionPercent: 1 }, { session });
        if (!referrer || referrer.suspended) return;

        const { commissionPercent } = ratesFor(s, referrer);
        const left = capKobo > 0 ? capKobo - (referee.referralCommissionKobo ?? 0) : 0;
        if (capKobo > 0 && left <= 0) return;
        const kobo = percentOf(amountKobo, commissionPercent, left);
        if (kobo <= 0) return;

        await Transaction.create(
          [
            {
              userId: referrer._id,
              type: "referral",
              status: "success",
              amount: kobo,
              reference: `COM-${basis === "topup" ? "T" : "O"}-${sourceRef}`,
              description: `Referral commission: ${pct(commissionPercent)} of ${maskEmail(referee.email)}'s ${basis === "topup" ? "top-up" : "order"}`,
              meta: { refereeId: String(referee._id), basis, sourceRef, percent: commissionPercent, baseKobo: amountKobo },
            },
          ],
          { session },
        );
        // Also what makes two payments at once for the same person conflict and retry, so the cap holds.
        await User.updateOne({ _id: referee._id }, { $inc: { referralCommissionKobo: kobo } }, { session });
        await User.updateOne({ _id: referrer._id }, { $inc: { balance: kobo } }, { session });
        paid = kobo;
      });
    } finally {
      await session.endSession();
    }
    return paid;
  } catch (err) {
    if (!isDuplicate(err)) console.error("[referrals] commission failed", err);
    return 0;
  }
}

/** The invited person's % bonus on their first top-up after signing up with a code. Once per person; never throws. */
export async function payFirstTopupBonus(refereeId: mongoose.Types.ObjectId | string, topupKobo: number): Promise<number> {
  try {
    const s = await getReferralSettings();
    if (!s.enabled || !(topupKobo > 0)) return 0;
    await connectDB();
    const capKobo = Math.round(s.firstTopupBonusCapNaira * 100);

    const session = await mongoose.startSession();
    let paid = 0;
    try {
      await session.withTransaction(async () => {
        paid = 0;
        // The claim: this is their first top-up since being referred, whatever the bonus turns out to be.
        const referee = await User.findOneAndUpdate(
          { _id: refereeId, referredBy: { $exists: true, $ne: null }, referralTopupBonusAt: { $exists: false } },
          { $set: { referralTopupBonusAt: new Date() } },
          { session, new: true },
        );
        if (!referee) return;
        const referrer = await User.findById(referee.referredBy, { suspended: 1, partnerTopupBonusPercent: 1 }, { session });
        if (!referrer || referrer.suspended) return;
        const { topupBonusPercent } = ratesFor(s, referrer);
        const kobo = percentOf(topupKobo, topupBonusPercent, capKobo);
        if (kobo <= 0) return;

        await Transaction.create(
          [
            {
              userId: referee._id,
              type: "bonus",
              status: "success",
              amount: kobo,
              reference: `REFTOPUP-${referee._id}`,
              description: `Referral bonus: ${pct(topupBonusPercent)} extra on your first top-up`,
              meta: { percent: topupBonusPercent, baseKobo: topupKobo },
            },
          ],
          { session },
        );
        await User.updateOne({ _id: referee._id }, { $inc: { balance: kobo }, $set: { referralTopupBonusKobo: kobo } }, { session });
        paid = kobo;
      });
    } finally {
      await session.endSession();
    }
    return paid;
  } catch (err) {
    if (!isDuplicate(err)) console.error("[referrals] first top-up bonus failed", err);
    return 0;
  }
}

/** Everything a successful top-up can trigger. Called once per credited top-up; never throws. */
export async function afterTopup(userId: mongoose.Types.ObjectId | string, topupKobo: number, reference: string) {
  await rewardReferrer(userId, "topup", { topupKobo });
  await payFirstTopupBonus(userId, topupKobo);
  await payCommission(userId, "topup", topupKobo, reference);
}

/**
 * An order has finished (completed, possibly after a partial refund): pay % commission on what was kept.
 * Safe to call more than once for the same order. Never throws.
 */
export async function afterOrderFinal(orderId: mongoose.Types.ObjectId | string) {
  try {
    await connectDB();
    const order = await Order.findById(orderId, { userId: 1, price: 1, reference: 1, status: 1, refunded: 1 }).lean();
    if (!order || order.status !== "completed") return;
    let kept = order.price;
    if (order.refunded) {
      const refund = await Transaction.findOne({ reference: `REF-${order.reference}`, type: "refund" }, { amount: 1 }).lean();
      // Full refunds set the status to "refunded", so this was partial. No record means ₦0 went back.
      kept -= refund?.amount ?? 0;
    }
    if (kept > 0) await payCommission(order.userId, "purchase", kept, order.reference);
  } catch (err) {
    console.error("[referrals] order commission failed", err);
  }
}
