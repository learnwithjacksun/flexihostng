import { OTP_MAX_ATTEMPTS, hashOtp, safeEqual } from "@/lib/auth";
import { adminEmails } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { getSignupBonusKobo } from "@/lib/settings";
import { Transaction } from "@/models/transaction";
import { Otp } from "@/models/otp";
import { User } from "@/models/user";

/** Check an emailed code and return the (possibly new) account. Used by web and bot sign-in. */
export async function consumeOtp(email: string, code: string) {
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
  // sign-up bonus: it is part of the insert, so it can only ever be granted once.
  const bonusKobo = await getSignupBonusKobo();
  const created = await User.findOneAndUpdate(
    { email },
    {
      $setOnInsert: { email, ...(bonusKobo > 0 ? { balance: bonusKobo, signupBonusKobo: bonusKobo } : {}) },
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
  return { user, signupBonusKobo } as const;
}
