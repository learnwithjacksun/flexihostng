import { jsonError } from "@/lib/api";
import { encrypt } from "@/lib/crypto";
import { logAudit } from "@/lib/audit";
import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { hintOf } from "@/lib/secret";
import { connectDB } from "@/lib/mongodb";
import { providerBody, providerView } from "@/lib/provider-schema";
import { Provider } from "@/models/provider";

export async function GET() {
  try {
    await requireAdmin();
    const list = await Provider.find().sort({ createdAt: -1 });
    return Response.json({ items: list.map(providerView) });
  } catch (err) {
    return handleAuthError(err);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    const parsed = providerBody.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid provider details");
    const { apiKey, ...rest } = parsed.data;
    await connectDB();
    const p = await Provider.create({ ...rest, apiKeyEnc: encrypt(apiKey), keyHint: hintOf(apiKey) });
    await logAudit(admin.email, "provider.create", `${rest.kind}:${rest.name}`);
    return Response.json({ provider: providerView(p) });
  } catch (err) {
    return handleAuthError(err);
  }
}
