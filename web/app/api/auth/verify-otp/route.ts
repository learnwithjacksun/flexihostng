import { connectDB } from "@/lib/mongodb";
import { OTP_MAX_ATTEMPTS, hashOtp, safeEqual, setSession } from "@/lib/auth";
import { adminEmails } from "@/lib/current-user";
import { verifySchema } from "@/lib/validation";
import { Otp } from "@/models/otp";
import { User } from "@/models/user";

export async function POST(request: Request) {
  const parsed = verifySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Enter the 5-digit code" }, { status: 400 });
  }
  const { email, code } = parsed.data;

  try {
    await connectDB();

    const otp = await Otp.findOne({ email });
    if (!otp || otp.expiresAt.getTime() < Date.now()) {
      return Response.json({ error: "Code expired. Request a new one." }, { status: 400 });
    }
    if (otp.attempts >= OTP_MAX_ATTEMPTS) {
      await otp.deleteOne();
      return Response.json({ error: "Too many attempts. Request a new code." }, { status: 429 });
    }

    if (!safeEqual(otp.codeHash, hashOtp(email, code))) {
      otp.attempts += 1;
      await otp.save();
      return Response.json({ error: "Incorrect code. Try again." }, { status: 400 });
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
      return Response.json({ error: "This account has been suspended. Contact support." }, { status: 403 });
    }
    await setSession(String(user._id), user.email);

    return Response.json({ ok: true, user: { email: user.email }, needsPhone: !user.phone });
  } catch (err) {
    console.error("verify-otp failed", err);
    return Response.json({ error: "Something went wrong. Try again." }, { status: 500 });
  }
}
