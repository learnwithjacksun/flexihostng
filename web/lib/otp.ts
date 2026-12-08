import { OTP_MAX_ATTEMPTS, hashOtp, safeEqual } from "@/lib/auth";
import { adminEmails } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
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

  // Find the user, or create the account automatically.
  const user = await User.findOneAndUpdate(
    { email },
    {
      $setOnInsert: { email },
      ...(adminEmails().includes(email) ? { $set: { role: "admin" } } : {}),
    },
    { upsert: true, new: true },
  );
  if (user.suspended) {
    return { error: "This account has been suspended. Contact support.", status: 403 } as const;
  }
  return { user } as const;
}
