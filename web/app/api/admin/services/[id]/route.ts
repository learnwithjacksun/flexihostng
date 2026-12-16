import { z } from "zod";
import { jsonError } from "@/lib/api";
import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { smmTypeSupported } from "@/lib/smm-pricing";
import { SmmService } from "@/models/smm-service";

const body = z.object({
  enabled: z.boolean().optional(),
  /** Final price per 1000 in naira; null clears the override. */
  priceOverrideNaira: z.number().min(0).nullable().optional(),
  /** Flat naira markup per 1000 for this service; null falls back to the provider's. */
  fixedMarkupNaira: z.number().min(0).max(1_000_000).nullable().optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    const parsed = body.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError("Invalid request");
    await connectDB();
    const { id } = await params;
    if (parsed.data.enabled) {
      const current = await SmmService.findById(id, { type: 1 }).lean().catch(() => null);
      if (current && !smmTypeSupported(current.type)) {
        return jsonError(`"${current.type}" services need details our order form doesn't collect, so they can't be sold`);
      }
    }
    const update: Record<string, unknown> = {};
    if (parsed.data.enabled !== undefined) update.enabled = parsed.data.enabled;
    if (parsed.data.priceOverrideNaira !== undefined) {
      update.priceOverrideKobo =
        parsed.data.priceOverrideNaira === null ? null : Math.round(parsed.data.priceOverrideNaira * 100);
    }
    if (parsed.data.fixedMarkupNaira !== undefined) {
      update.fixedMarkupKobo =
        parsed.data.fixedMarkupNaira === null ? null : Math.round(parsed.data.fixedMarkupNaira * 100);
    }
    const s = await SmmService.findByIdAndUpdate(id, update, { new: true }).catch(() => null);
    if (!s) return jsonError("Service not found", 404);
    return Response.json({ ok: true });
  } catch (err) {
    return handleAuthError(err);
  }
}
