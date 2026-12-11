import { apiRoute, json } from "@/lib/api-v1";
import { detectBrand } from "@/lib/brands";
import { connectDB } from "@/lib/mongodb";
import { per1000Kobo } from "@/lib/smm-pricing";
import { Provider } from "@/models/provider";
import { SmmService } from "@/models/smm-service";

/** GET /api/v1/boosting/services?category=&search= */
export const GET = apiRoute(async (request) => {
  const sp = new URL(request.url).searchParams;
  const category = sp.get("category")?.trim();
  const search = sp.get("search")?.trim().toLowerCase();

  await connectDB();
  const providers = await Provider.find({ kind: "smm", active: true });
  const byId = new Map(providers.map((p) => [String(p._id), p]));
  const services = await SmmService.find({
    providerId: { $in: providers.map((p) => p._id) },
    enabled: true,
    ...(category ? { category } : {}),
  })
    .sort({ category: 1, name: 1 })
    .lean();

  const data = [];
  for (const s of services) {
    const p = byId.get(String(s.providerId));
    if (!p) continue;
    if (search && !`${s.name} ${s.category}`.toLowerCase().includes(search)) continue;
    data.push({
      id: String(s._id),
      name: s.name,
      category: s.category,
      platform: (detectBrand(s.category) ?? detectBrand(s.name))?.key ?? null,
      price_per_1000_kobo: per1000Kobo(s, p),
      currency: "NGN",
      min: s.min,
      max: s.max,
    });
  }
  return json({ data });
});
