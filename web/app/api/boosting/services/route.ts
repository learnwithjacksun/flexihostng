import { connection } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { per1000Kobo, pricedSmmProviders, smmTypeSupported } from "@/lib/smm-pricing";
import { SmmService } from "@/models/smm-service";

/** Public catalog: enabled services from active SMM providers, with final prices. */
export async function GET() {
  await connection(); // live prices: always at request time, never baked in at build
  await connectDB();
  const byId = await pricedSmmProviders();
  const services = await SmmService.find({
    providerId: { $in: [...byId.values()].map((x) => x.provider._id) },
    enabled: true,
  })
    .sort({ category: 1, name: 1 })
    .lean();

  const categories: Record<string, { id: string; name: string; per1000: number; min: number; max: number }[]> = {};
  for (const s of services) {
    const priced = byId.get(String(s.providerId));
    if (!priced || !smmTypeSupported(s.type)) continue;
    (categories[s.category] ??= []).push({
      id: String(s._id),
      name: s.name,
      per1000: per1000Kobo(s, priced.provider, priced.rate),
      min: s.min,
      max: s.max,
    });
  }
  return Response.json({
    categories: Object.entries(categories).map(([name, items]) => ({ name, items })),
  });
}
