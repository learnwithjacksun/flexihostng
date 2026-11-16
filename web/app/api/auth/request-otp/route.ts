import { connectDB } from "@/lib/mongodb";
import { OTP_RESEND_MS, OTP_TTL_MS, generateOtp, hashOtp } from "@/lib/auth";
import { sendOtpEmail } from "@/lib/email";
import { emailSchema } from "@/lib/validation";
import { Otp } from "@/models/otp";

export async function POST(request: Request) {
  const parsed = emailSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Enter a valid email address" }, { status: 400 });
  }
  const { email } = parsed.data;

  try {
    await connectDB();

    const existing = await Otp.findOne({ email });
    if (existing) {
      const wait = existing.lastSentAt.getTime() + OTP_RESEND_MS - Date.now();
      if (wait > 0) {
        return Response.json(
          { error: `Please wait ${Math.ceil(wait / 1000)}s before requesting a new code` },
          { status: 429 },
        );
      }
    }

    const code = generateOtp();
    await Otp.findOneAndUpdate(
      { email },
      {
        codeHash: hashOtp(email, code),
        attempts: 0,
        lastSentAt: new Date(),
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
      },
      { upsert: true },
    );
    await sendOtpEmail(email, code);

    return Response.json({ ok: true });
  } catch (err) {
    console.error("request-otp failed", err);
    return Response.json({ error: "Could not send the code. Try again." }, { status: 500 });
  }
}
