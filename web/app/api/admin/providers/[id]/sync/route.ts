import { jsonError } from "@/lib/api";
import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { smmClient } from "@/lib/providers/registry";
import { Provider } from "@/models/provider";
import { SmmService } from "@/models/smm-service";

/** Pull the provider's SMM service list into our catalog (keeps admin overrides/toggles). */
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

    await SmmService.bulkWrite(
      list.map((s) => ({
        updateOne: {
          filter: { providerId: p._id, externalId: s.externalId },
          update: {
            $set: { name: s.name, category: s.category, rate: s.rate, min: s.min, max: s.max },
            $setOnInsert: { enabled: true },
          },
          upsert: true,
        },
      })),
    );
    return Response.json({ ok: true, count: list.length });
  } catch (err) {
    return handleAuthError(err);
  }
}
