import { z } from "zod";
import { jsonError } from "@/lib/api";
import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { SmmService } from "@/models/smm-service";

const body = z.object({
  enabled: z.boolean().optional(),
  /** Final price per 1000 in naira; null clears the override. */
  priceOverrideNaira: z.number().min(0).nullable().optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    const parsed = body.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError("Invalid request");
    await connectDB();
    const { id } = await params;
    const update: Record<string, unknown> = {};
    if (parsed.data.enabled !== undefined) update.enabled = parsed.data.enabled;
    if (parsed.data.priceOverrideNaira !== undefined) {
      update.priceOverrideKobo =
        parsed.data.priceOverrideNaira === null ? null : Math.round(parsed.data.priceOverrideNaira * 100);
    }
    const s = await SmmService.findByIdAndUpdate(id, update, { new: true }).catch(() => null);
    if (!s) return jsonError("Service not found", 404);
    return Response.json({ ok: true });
  } catch (err) {
    return handleAuthError(err);
  }
}
