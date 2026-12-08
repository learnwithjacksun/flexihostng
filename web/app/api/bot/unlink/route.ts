import { jsonError } from "@/lib/api";
import { botTelegramId } from "@/lib/bot-auth";
import { connectDB } from "@/lib/mongodb";
import { User } from "@/models/user";

export async function POST(request: Request) {
  const telegramId = botTelegramId(request.headers);
  if (!telegramId) return jsonError("Forbidden", 403);
  await connectDB();
  await User.updateMany({ telegramId }, { $unset: { telegramId: 1 } });
  return Response.json({ ok: true });
}
