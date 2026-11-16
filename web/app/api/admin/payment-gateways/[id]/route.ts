import { z } from "zod";
import { jsonError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { encrypt } from "@/lib/crypto";
import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { isGatewayId } from "@/lib/payments";
import { clearGatewayConfigCache } from "@/lib/payments/config";
import { hintOf } from "@/lib/secret";
import { PaymentGatewayConfig } from "@/models/payment-gateway";

const body = z.object({
  enabled: z.boolean().optional(),
  /** Write-only. Omit to keep the stored key. */
  secret: z.string().trim().min(8).max(500).optional(),
  clearSecret: z.boolean().optional(),
  baseUrl: z.union([z.url(), z.literal("")]).optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;
    if (!isGatewayId(id)) return jsonError("Unknown payment provider", 404);

    const parsed = body.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError("Check the values and try again");
    const { enabled, secret, clearSecret, baseUrl } = parsed.data;

    await connectDB();
    const set: Record<string, unknown> = { updatedBy: admin.email };
    const unset: Record<string, 1> = {};
    if (enabled !== undefined) set.enabled = enabled;
    if (baseUrl !== undefined) {
      if (baseUrl) set.baseUrl = baseUrl.replace(/\/+$/, "");
      else unset.baseUrl = 1;
    }
    if (secret) {
      set.secretEnc = encrypt(secret);
      set.secretHint = hintOf(secret);
    } else if (clearSecret) {
      unset.secretEnc = 1;
      unset.secretHint = 1;
    }

    await PaymentGatewayConfig.updateOne(
      { gateway: id },
      { $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}), $setOnInsert: { gateway: id } },
      { upsert: true },
    );
    clearGatewayConfigCache();

    const changes = [enabled !== undefined && `enabled=${enabled}`, secret && "key replaced", clearSecret && "key removed", baseUrl !== undefined && "base url"]
      .filter(Boolean)
      .join(", ");
    await logAudit(admin.email, "payment_gateway.update", id, { changes });
    return Response.json({ ok: true });
  } catch (err) {
    return handleAuthError(err);
  }
}
