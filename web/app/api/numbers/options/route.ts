import { jsonError } from "@/lib/api";
import { isoFor } from "@/lib/countries";
import { activeProvider, numbersClient } from "@/lib/providers/registry";
import { ProviderError } from "@/lib/providers/types";

/** Services and countries for the numbers page (cached briefly in memory). */
let cache: { at: number; data: unknown } | null = null;

export async function GET() {
  if (cache && Date.now() - cache.at < 5 * 60_000) return Response.json(cache.data);
  try {
    const client = numbersClient(await activeProvider("numbers"));
    const [services, countries] = await Promise.all([client.services(), client.countries()]);
    const data = { services, countries: countries.map((c) => ({ ...c, iso: isoFor(c.name) ?? null })) };
    cache = { at: Date.now(), data };
    return Response.json(data);
  } catch (err) {
    if (err instanceof Response) return err;
    console.error("[numbers/options]", err);
    return jsonError(err instanceof ProviderError ? err.message : "Could not load options", 502);
  }
}
