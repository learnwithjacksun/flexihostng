import { setSession } from "@/lib/auth";
import { consumeOtp } from "@/lib/otp";
import { verifySchema } from "@/lib/validation";

export async function POST(request: Request) {
  const parsed = verifySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Enter the 5-digit code" }, { status: 400 });
  }
  const { email, code } = parsed.data;

  try {
    const result = await consumeOtp(email, code);
    if ("error" in result) return Response.json({ error: result.error }, { status: result.status });
    const { user } = result;
    await setSession(String(user._id), user.email);

    return Response.json({ ok: true, user: { email: user.email }, needsPhone: !user.phone, signupBonusKobo: result.signupBonusKobo });
  } catch (err) {
    console.error("verify-otp failed", err);
    return Response.json({ error: "Something went wrong. Try again." }, { status: 500 });
  }
}
