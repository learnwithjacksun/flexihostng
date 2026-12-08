import { z } from "zod";
import { jsonError } from "@/lib/api";
import { isBotRequest } from "@/lib/bot-auth";
import { consumeOtp } from "@/lib/otp";
import { verifySchema } from "@/lib/validation";
import { User } from "@/models/user";

const bodySchema = verifySchema.extend({ telegramId: z.string().regex(/^\d{1,20}$/) });

/** Link a Telegram account after the user proves they own the email. */
export async function POST(request: Request) {
  if (!isBotRequest(request.headers)) return jsonError("Forbidden", 403);
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Enter the 5-digit code");
  const { email, code, telegramId } = parsed.data;

  try {
    const result = await consumeOtp(email, code);
    if ("error" in result) return jsonError(result.error!, result.status);
    // A Telegram account points at one user only.
    await User.updateMany({ telegramId, _id: { $ne: result.user._id } }, { $unset: { telegramId: 1 } });
    await User.updateOne({ _id: result.user._id }, { $set: { telegramId } });
    return Response.json({ ok: true, email: result.user.email });
  } catch (err) {
    console.error("[bot/link]", err);
    return jsonError("Something went wrong. Try again.", 500);
  }
}
