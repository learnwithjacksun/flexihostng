import { randomInt } from "node:crypto";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { getReferralSettings, type ReferralSettings, type ReferralTrigger } from "@/lib/settings";
import { Transaction } from "@/models/transaction";
import { User } from "@/models/user";

/**
 * Referrals. Rules that always hold:
 * - only a brand-new account can be referred (referredBy is only set when the account is inserted),
 * - nobody can refer themselves (a new account has no code yet),
 * - a suspended referrer earns nothing,
 * - each referred user pays out at most once (claim + credit in one DB transaction, unique REF-<id> reference).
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

/** The rules in plain words, for the referrals page and the bots. */
export function describeRules(s: ReferralSettings) {
  const when =
    s.trigger === "signup"
      ? "sign up"
      : s.trigger === "topup"
        ? s.minTopupNaira > 0
          ? `top up ${naira(s.minTopupNaira)} or more`
          : "make their first top-up"
        : "make their first purchase";
  return {
    referrer: `Earn ${naira(s.referrerBonusNaira)} for each person you invite, once they ${when}.`,
    referee: s.refereeBonusNaira > 0 ? `They get an extra ${naira(s.refereeBonusNaira)} welcome bonus when they sign up with your code.` : null,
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
