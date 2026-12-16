import { apiRoute, json } from "@/lib/api-v1";
import { detectBrand } from "@/lib/brands";
import { connectDB } from "@/lib/mongodb";
import { per1000Kobo, pricedSmmProviders, smmTypeSupported } from "@/lib/smm-pricing";
import { SmmService } from "@/models/smm-service";

/** GET /api/v1/boosting/services?category=&search= */
export const GET = apiRoute(async (request) => {
  const sp = new URL(request.url).searchParams;
  const category = sp.get("category")?.trim();
  const search = sp.get("search")?.trim().toLowerCase();

  await connectDB();
  const byId = await pricedSmmProviders();
  const services = await SmmService.find({
    providerId: { $in: [...byId.values()].map((x) => x.provider._id) },
    enabled: true,
    ...(category ? { category } : {}),
  })
    .sort({ category: 1, name: 1 })
    .lean();

  const data = [];
  for (const s of services) {
    const priced = byId.get(String(s.providerId));
    if (!priced || !smmTypeSupported(s.type)) continue;
    if (search && !`${s.name} ${s.category}`.toLowerCase().includes(search)) continue;
    data.push({
      id: String(s._id),
      name: s.name,
      category: s.category,
      platform: (detectBrand(s.category) ?? detectBrand(s.name))?.key ?? null,
      price_per_1000_kobo: per1000Kobo(s, priced.provider, priced.rate),
      currency: "NGN",
      min: s.min,
      max: s.max,
    });
  }
  return json({ data });
});
