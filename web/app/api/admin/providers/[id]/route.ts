import { jsonError } from "@/lib/api";
import { encrypt } from "@/lib/crypto";
import { logAudit } from "@/lib/audit";
import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { hintOf } from "@/lib/secret";
import { connectDB } from "@/lib/mongodb";
import { providerBody, providerView } from "@/lib/provider-schema";
import { Provider } from "@/models/provider";
import { SmmService } from "@/models/smm-service";

type Ctx = { params: Promise<{ id: string }> };

// Partial update. `apiKey` is optional here: omit it to keep the stored key.
const patchBody = providerBody.partial();

export async function PATCH(request: Request, { params }: Ctx) {
  try {
    const admin = await requireAdmin();
    const parsed = patchBody.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid provider details");
    const { apiKey, ...rest } = parsed.data;
    await connectDB();
    const { id } = await params;
    const p = await Provider.findByIdAndUpdate(
      id,
      { ...rest, ...(apiKey ? { apiKeyEnc: encrypt(apiKey), keyHint: hintOf(apiKey) } : {}) },
      { new: true },
    ).catch(() => null);
    if (!p) return jsonError("Provider not found", 404);
    await logAudit(admin.email, apiKey ? "provider.rotate_key" : "provider.update", `${p.kind}:${p.name}`, {
      fields: Object.keys(rest),
    });
    return Response.json({ provider: providerView(p) });
  } catch (err) {
    return handleAuthError(err);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const admin = await requireAdmin();
    await connectDB();
    const { id } = await params;
    const gone = await Provider.findByIdAndDelete(id);
    if (gone) await logAudit(admin.email, "provider.delete", `${gone.kind}:${gone.name}`);
    await SmmService.deleteMany({ providerId: id });
    return Response.json({ ok: true });
  } catch (err) {
    return handleAuthError(err);
  }
}
