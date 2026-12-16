import { jsonError } from "@/lib/api";
import { encrypt } from "@/lib/crypto";
import { logAudit } from "@/lib/audit";
import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { hintOf } from "@/lib/secret";
import { describeRate } from "@/lib/fx";
import { connectDB } from "@/lib/mongodb";
import { providerBody, providerView } from "@/lib/provider-schema";
import { Provider } from "@/models/provider";
import { SmmService } from "@/models/smm-service";

export async function GET() {
  try {
    await requireAdmin();
    await connectDB();
    const list = await Provider.find().sort({ createdAt: -1 });
    const items = list.map(providerView);
    const [counts, rates] = await Promise.all([
      SmmService.aggregate<{ _id: unknown; n: number }>([
        { $match: { enabled: true } },
        { $group: { _id: "$providerId", n: { $sum: 1 } } },
      ]),
      Promise.all([...new Set(items.map((p) => p.currency))].map(describeRate)),
    ]);
    const enabled = new Map(counts.map((c) => [String(c._id), c.n]));
    return Response.json({
      items: items.map((p) => ({ ...p, servicesEnabled: p.kind === "smm" ? (enabled.get(p.id) ?? 0) : null })),
      /** How each currency in use is converted to naira right now. */
      rates: Object.fromEntries(rates.map((r) => [r.currency, r])),
    });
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
