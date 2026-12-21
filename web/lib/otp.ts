import { OTP_MAX_ATTEMPTS, hashOtp, safeEqual } from "@/lib/auth";
import { adminEmails } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { normalizeReferralCode, ratesFor, resolveReferrer, rewardReferrer } from "@/lib/referrals";
import { getReferralSettings, getSignupBonusKobo } from "@/lib/settings";
import { Transaction } from "@/models/transaction";
import { Otp } from "@/models/otp";
import { User } from "@/models/user";

/** What happened to a referral code given at sign-in. */
export type ReferralOutcome = "applied" | "existing_account" | "invalid" | "disabled" | null;

/**
 * Check an emailed code and return the (possibly new) account. Used by web and bot sign-in.
 * `ref` (a referral code) only counts when this creates the account.
 */
export async function consumeOtp(email: string, code: string, opts: { ref?: string | null } = {}) {
  await connectDB();

  const otp = await Otp.findOne({ email });
  if (!otp || otp.expiresAt.getTime() < Date.now()) {
    return { error: "Code expired. Request a new one.", status: 400 } as const;
  }
  if (otp.attempts >= OTP_MAX_ATTEMPTS) {
    await otp.deleteOne();
    return { error: "Too many attempts. Request a new code.", status: 429 } as const;
  }

  if (!safeEqual(otp.codeHash, hashOtp(email, code))) {
    otp.attempts += 1;
    await otp.save();
    return { error: "Incorrect code. Try again.", status: 400 } as const;
  }

  await otp.deleteOne();

  // Find the user, or create the account automatically. A brand-new account starts with the
  // sign-up bonus, and with its referrer and welcome bonus when it used a code: all part of the
  // insert, so they can only ever be granted to a new account, once.
  const bonusKobo = await getSignupBonusKobo();
  const refCode = normalizeReferralCode(opts.ref);
  const referral = await getReferralSettings();
  const referrer = refCode && referral.enabled ? await resolveReferrer(refCode) : null;
  // A normal code gives the instant welcome bonus. An influencer's code gives their bonus instead, locked until
  // the new user has spent or deposited the target (recorded now, so later admin changes don't move the goalposts).
  const rates = referrer ? ratesFor(referral, referrer) : null;
  const influencerKobo = rates?.influencer ? Math.round(rates.lockedBonusNaira * 100) : 0;
  const targetKobo = rates?.influencer ? Math.round(rates.unlockTargetNaira * 100) : 0;
  const lockedKobo = influencerKobo > 0 && targetKobo > 0 ? influencerKobo : 0;
  const welcomeKobo = !referrer ? 0 : rates?.influencer ? (lockedKobo ? 0 : influencerKobo) : Math.round(referral.refereeBonusNaira * 100);
  const startKobo = bonusKobo + welcomeKobo;
  const created = await User.findOneAndUpdate(
    { email },
    {
      $setOnInsert: {
        email,
        ...(startKobo > 0 ? { balance: startKobo } : {}),
        ...(bonusKobo > 0 ? { signupBonusKobo: bonusKobo } : {}),
        ...(referrer ? { referredBy: referrer._id } : {}),
        ...(welcomeKobo > 0 ? { referralWelcomeKobo: welcomeKobo } : {}),
        ...(lockedKobo > 0 ? { lockedBonusKobo: lockedKobo, lockedBonusTargetKobo: targetKobo, lockedBonusBasis: referral.unlockBasis } : {}),
      },
      ...(adminEmails().includes(email) ? { $set: { role: "admin" } } : {}),
    },
    { upsert: true, returnDocument: "after", includeResultMetadata: true },
  );
  const user = created.value!;
  const isNew = !created.lastErrorObject?.updatedExisting;
  if (user.suspended) {
    return { error: "This account has been suspended. Contact support.", status: 403 } as const;
  }

  let signupBonusKobo = 0;
  if (isNew && bonusKobo > 0) {
    signupBonusKobo = bonusKobo;
    // Receipt for the wallet history. The unique reference keeps it idempotent; never fail sign-in over it.
    await Transaction.create({
      userId: user._id,
      type: "bonus",
      status: "success",
      amount: bonusKobo,
      reference: `BONUS-${user._id}`,
      description: "Sign-up bonus",
    }).catch((err) => console.error("[otp] could not record sign-up bonus", err));
  }

  let referralOutcome: ReferralOutcome = null;
  if (opts.ref) {
    if (!isNew) referralOutcome = "existing_account";
    else if (!referral.enabled) referralOutcome = "disabled";
    else referralOutcome = referrer ? "applied" : "invalid";
  }
  let referralWelcomeKobo = 0;
  let referralLockedBonus: { kobo: number; targetKobo: number; basis: string } | null = null;
  if (isNew && referrer) {
    if (lockedKobo > 0) {
      referralLockedBonus = { kobo: lockedKobo, targetKobo, basis: referral.unlockBasis };
      // Shown in their history as pending until it unlocks (lib/referrals.ts checkLockedBonus).
      await Transaction.create({
        userId: user._id,
        type: "bonus",
        status: "pending",
        amount: lockedKobo,
        reference: `REFLOCK-${user._id}`,
        description: `Referral bonus (locked until you ${referral.unlockBasis === "spend" ? "spend" : "deposit"} ₦${(targetKobo / 100).toLocaleString("en-NG")})`,
      }).catch((err) => console.error("[otp] could not record locked referral bonus", err));
    }
    if (welcomeKobo > 0) {
      referralWelcomeKobo = welcomeKobo;
      await Transaction.create({
        userId: user._id,
        type: "bonus",
        status: "success",
        amount: welcomeKobo,
        reference: `REFWELCOME-${user._id}`,
        description: "Referral welcome bonus",
      }).catch((err) => console.error("[otp] could not record referral welcome bonus", err));
    }
    await rewardReferrer(user._id, "signup"); // pays only if "signup" is the admin's trigger; never throws
  }
  return { user, signupBonusKobo, referralWelcomeKobo, referralLockedBonus, referralOutcome } as const;
}
