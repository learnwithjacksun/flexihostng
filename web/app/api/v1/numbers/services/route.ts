import { apiRoute, json } from "@/lib/api-v1";
import { getNumberOptions } from "@/lib/numbers-catalog";

/** GET /api/v1/numbers/services */
export const GET = apiRoute(async () => {
  const { services } = await getNumberOptions();
  return json({ data: services.map((s) => ({ code: s.code, name: s.name })) });
});
