import { jsonError } from "@/lib/api";
import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { smmClient } from "@/lib/providers/registry";
import { smmTypeSupported } from "@/lib/smm-pricing";
import { Provider } from "@/models/provider";
import { SmmService } from "@/models/smm-service";

/**
 * Pull the provider's SMM service list into our catalog (keeps admin overrides/toggles).
 * Types our order form can't send are kept off, and services the panel dropped are switched off
 * (not deleted: past orders point to them).
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    await connectDB();
    const { id } = await params;
    const p = await Provider.findById(id).catch(() => null);
    if (!p || p.kind !== "smm") return jsonError("SMM provider not found", 404);

    let list;
    try {
      list = await smmClient(p).listServices();
    } catch (err) {
      return jsonError(err instanceof Error ? err.message : "Sync failed", 502);
    }

    // An empty list is more likely a panel hiccup than "every service was removed": change nothing.
    if (list.length === 0) return jsonError("The panel returned no services. Nothing was changed.", 502);

    let unsupported = 0;
    await SmmService.bulkWrite(
      list.map((s) => {
        const supported = smmTypeSupported(s.type);
        if (!supported) unsupported++;
        const fields = { name: s.name, category: s.category, rate: s.rate, min: s.min, max: s.max, type: s.type ?? null };
        return {
          updateOne: {
            filter: { providerId: p._id, externalId: s.externalId },
            update: supported
              ? { $set: fields, $setOnInsert: { enabled: true } }
              : { $set: { ...fields, enabled: false } },
            upsert: true,
          },
        };
      }),
    );
    const retired = await SmmService.updateMany(
      { providerId: p._id, externalId: { $nin: list.map((s) => s.externalId) }, enabled: true },
      { $set: { enabled: false } },
    );
    return Response.json({ ok: true, count: list.length, unsupported, retired: retired.modifiedCount });
  } catch (err) {
    return handleAuthError(err);
  }
}
