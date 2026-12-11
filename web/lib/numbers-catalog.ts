import { isoFor } from "@/lib/countries";
import { activeProvider, numbersClient } from "@/lib/providers/registry";

export type NumberOptions = {
  services: { code: string; name: string }[];
  countries: { id: string; name: string; iso: string | null }[];
};

// Services and countries change rarely: keep them in memory for 5 minutes (per server instance).
let cache: { at: number; data: NumberOptions } | null = null;
const TTL_MS = 5 * 60_000;

/** Virtual-number services and countries from the active provider. Throws OrderError/ProviderError. */
export async function getNumberOptions(): Promise<NumberOptions> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.data;
  const client = numbersClient(await activeProvider("numbers"));
  const [services, countries] = await Promise.all([client.services(), client.countries()]);
  const data = { services, countries: countries.map((c) => ({ ...c, iso: isoFor(c.name) ?? null })) };
  cache = { at: Date.now(), data };
  return data;
}

/** Display names for a service/country code pair, falling back to the codes. Never throws. */
export async function numberNames(service: string, country: string) {
  try {
    const { services, countries } = await getNumberOptions();
    return {
      serviceName: services.find((s) => s.code === service)?.name ?? service,
      countryName: countries.find((c) => c.id === country)?.name ?? country,
    };
  } catch {
    return { serviceName: service, countryName: country };
  }
}
