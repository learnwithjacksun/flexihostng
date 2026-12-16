import { z } from "zod";
import { jsonError } from "@/lib/api";
import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { providerRate } from "@/lib/providers/registry";
import { per1000Kobo, smmTypeSupported } from "@/lib/smm-pricing";
import { Provider } from "@/models/provider";
import { SmmService } from "@/models/smm-service";

const PAGE = 50;
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function GET(request: Request) {
  try {
    await requireAdmin();
    await connectDB();
    const sp = new URL(request.url).searchParams;
    const page = Math.max(1, Number(sp.get("page")) || 1);
    const filter: Record<string, unknown> = {};
    if (sp.get("category")) filter.category = sp.get("category");
    if (sp.get("provider")) filter.providerId = sp.get("provider");
    if (sp.get("enabled") === "yes") filter.enabled = true;
    if (sp.get("enabled") === "no") filter.enabled = false;
    if (sp.get("search")) filter.name = { $regex: escapeRegex(sp.get("search")!), $options: "i" };

    const [items, total, categories, providers] = await Promise.all([
      SmmService.find(filter).sort({ category: 1, name: 1 }).skip((page - 1) * PAGE).limit(PAGE).lean(),
      SmmService.countDocuments(filter),
      SmmService.distinct("category"),
      Provider.find({ kind: "smm" }),
    ]);
    const byId = new Map(providers.map((p) => [String(p._id), p]));
    const rates = new Map(await Promise.all(providers.map(async (p) => [String(p._id), await providerRate(p)] as const)));

    return Response.json({
      items: items.map((s) => {
        const p = byId.get(String(s.providerId));
        const rate = rates.get(String(s.providerId));
        return {
          id: String(s._id),
          name: s.name,
          category: s.category,
          provider: p?.name ?? "?",
          rate: s.rate,
          min: s.min,
          max: s.max,
          enabled: s.enabled,
          type: s.type ?? null,
          /** False for panel types our order form can't send (custom comments, packages…): never sold. */
          supported: smmTypeSupported(s.type),
          priceOverrideKobo: s.priceOverrideKobo ?? null,
          fixedMarkupKobo: s.fixedMarkupKobo ?? null,
          providerFixedMarkupKobo: p?.fixedMarkupKobo ?? 0,
          /** Null when the provider has no usable exchange rate (its services are hidden from customers). */
          per1000: p && rate ? per1000Kobo(s, p, rate) : null,
        };
      }),
      categories: categories.sort(),
      providers: providers.map((p) => ({ id: String(p._id), name: p.name })),
      page,
      pageSize: PAGE,
      total,
      totalPages: Math.max(1, Math.ceil(total / PAGE)),
    });
  } catch (err) {
    return handleAuthError(err);
  }
}

const bulkBody = z.object({
  category: z.string().min(1),
  provider: z.string().optional(),
  enabled: z.boolean(),
});

/** Enable/disable a whole category at once. */
export async function PATCH(request: Request) {
  try {
    await requireAdmin();
    const parsed = bulkBody.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError("Invalid request");
    await connectDB();
    const { category, provider, enabled } = parsed.data;
    // Service types the order form can't send are never enabled.
    const onlySupported = enabled ? { $or: [{ type: { $exists: false } }, { type: null }, { type: /^\s*default\s*$/i }] } : {};
    const r = await SmmService.updateMany(
      { category, ...(provider ? { providerId: provider } : {}), ...onlySupported },
      { enabled },
    );
    return Response.json({ ok: true, modified: r.modifiedCount });
  } catch (err) {
    return handleAuthError(err);
  }
}
