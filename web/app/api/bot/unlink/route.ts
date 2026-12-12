import { jsonError } from "@/lib/api";
import { botUser } from "@/lib/bot-auth";
import { connectDB } from "@/lib/mongodb";
import { User } from "@/models/user";

export async function POST(request: Request) {
  const bot = botUser(request.headers);
  if (!bot) return jsonError("Forbidden", 403);
  await connectDB();
  await User.updateMany({ [bot.field]: bot.id }, { $unset: { [bot.field]: 1 } });
  return Response.json({ ok: true });
}
