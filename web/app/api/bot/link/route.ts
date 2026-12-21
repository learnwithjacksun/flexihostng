import { z } from "zod";
import { jsonError } from "@/lib/api";
import { CHANNELS, botChannel } from "@/lib/bot-auth";
import { consumeOtp } from "@/lib/otp";
import { verifySchema } from "@/lib/validation";
import { User } from "@/models/user";

const bodySchema = verifySchema.extend({
  telegramId: z.string().optional(),
  whatsappId: z.string().optional(),
  /** Referral code: only counts when this sign-in creates the account. */
  ref: z.string().max(40).optional(),
});

/** Link a chat account (Telegram or WhatsApp, by the bot's key) after the user proves they own the email. */
export async function POST(request: Request) {
  const channel = botChannel(request.headers);
  if (!channel) return jsonError("Forbidden", 403);
  const { idField, idRe } = CHANNELS[channel];
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Enter the 5-digit code");
  const { email, code } = parsed.data;
  const chatId = parsed.data[idField]; // each key may only link its own app's id
  if (!chatId || !idRe.test(chatId)) return jsonError("Bad request");

  try {
    const result = await consumeOtp(email, code, { ref: parsed.data.ref });
    if ("error" in result) return jsonError(result.error!, result.status);
    // A chat account points at one user only.
    await User.updateMany({ [idField]: chatId, _id: { $ne: result.user._id } }, { $unset: { [idField]: 1 } });
    await User.updateOne({ _id: result.user._id }, { $set: { [idField]: chatId } });
    return Response.json({
      ok: true,
      email: result.user.email,
      signupBonusKobo: result.signupBonusKobo,
      referralWelcomeKobo: result.referralWelcomeKobo,
      referralLockedBonus: result.referralLockedBonus,
      referral: result.referralOutcome,
    });
  } catch (err) {
    console.error("[bot/link]", err);
    return jsonError("Something went wrong. Try again.", 500);
  }
}
