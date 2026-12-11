import { apiRoute, json } from "@/lib/api-v1";
import { getNumberOptions } from "@/lib/numbers-catalog";

/** GET /api/v1/numbers/countries */
export const GET = apiRoute(async () => {
  const { countries } = await getNumberOptions();
  return json({ data: countries.map((c) => ({ id: c.id, name: c.name, iso: c.iso })) });
});
