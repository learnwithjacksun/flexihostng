import { z } from "zod";
import { jsonError } from "@/lib/api";
import { MAX_ACTIVE_KEYS, generateApiKey } from "@/lib/api-v1";
import { handleAuthError, requireSessionUser } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { getApiSettings } from "@/lib/settings";
import { ApiKey } from "@/models/api-key";

const keyView = (k: { _id: unknown; name: string; prefix: string; hint: string; createdAt?: Date; lastUsedAt?: Date | null }) => ({
  id: String(k._id),
  name: k.name,
  display: `${k.prefix}…${k.hint}`,
  createdAt: k.createdAt ?? null,
  lastUsedAt: k.lastUsedAt ?? null,
});

/** The signed-in user's active API keys, plus whether the API is usable for them. */
export async function GET() {
  try {
    const user = await requireSessionUser();
    await connectDB();
    const [keys, settings] = await Promise.all([
      ApiKey.find({ userId: user._id, revokedAt: null }).sort({ createdAt: -1 }).lean(),
      getApiSettings(),
    ]);
    return Response.json({
      keys: keys.map(keyView),
      maxKeys: MAX_ACTIVE_KEYS,
      access: { platform: settings.enabled, account: user.apiEnabled !== false, rateLimitPerMin: settings.rateLimitPerMin },
    });
  } catch (err) {
    return handleAuthError(err);
  }
}

const createSchema = z.object({ name: z.string().trim().min(1, "Give the key a name").max(60, "Keep the name under 60 characters") });

/** Create a key. The full key is returned only in this response. */
export async function POST(request: Request) {
  try {
    const user = await requireSessionUser();
    const parsed = createSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Give the key a name");
    await connectDB();
    if (user.apiEnabled === false) return jsonError("API access is turned off for this account. Contact support.", 403);
    const active = await ApiKey.countDocuments({ userId: user._id, revokedAt: null });
    if (active >= MAX_ACTIVE_KEYS) return jsonError(`You can have up to ${MAX_ACTIVE_KEYS} active keys. Revoke one first.`, 409);

    const { key, hash, prefix, hint } = generateApiKey();
    const doc = await ApiKey.create({ userId: user._id, name: parsed.data.name, prefix, hash, hint });
    return Response.json({ key, apiKey: keyView(doc) }, { status: 201 });
  } catch (err) {
    return handleAuthError(err);
  }
}
