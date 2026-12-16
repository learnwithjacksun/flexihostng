import { connectDB } from "@/lib/mongodb";
import { providerRate, withMarkupKobo } from "@/lib/providers/registry";
import { Provider } from "@/models/provider";

type P = { markupPercent?: number | null; fixedMarkupKobo?: number | null };
type S = { rate: number; priceOverrideKobo?: number | null; fixedMarkupKobo?: number | null };

/**
 * User-facing price per 1000 in kobo (override wins). Server-side only source of truth.
 * `ngnRate` is NGN per 1 unit of the provider's currency (from providerRate).
 * A service's own fixed markup replaces the provider's when set.
 */
export const per1000Kobo = (s: S, p: P, ngnRate: number) =>
  s.priceOverrideKobo != null
    ? s.priceOverrideKobo
    : withMarkupKobo(s.rate, { ...p, fixedMarkupKobo: s.fixedMarkupKobo ?? p.fixedMarkupKobo }, ngnRate);

export const smmPriceKobo = (s: S, p: P, ngnRate: number, quantity: number) =>
  Math.ceil((per1000Kobo(s, p, ngnRate) * quantity) / 1000);

/**
 * Our order form only sends a link and a quantity. Panel service types that need more
 * (custom comments, packages, mentions, subscriptions, polls…) would be rejected, so they're not sold.
 * Panels that don't report a type are treated as "Default".
 */
export const smmTypeSupported = (type?: string | null) => !type || type.trim().toLowerCase() === "default";

/**
 * Active SMM providers that can be priced right now, keyed by id, with their NGN rate.
 * A provider without a usable exchange rate is left out, so its services are never shown at a guessed price.
 */
export async function pricedSmmProviders() {
  await connectDB();
  const providers = await Provider.find({ kind: "smm", active: true });
  const rates = await Promise.all(providers.map((p) => providerRate(p)));
  const out = new Map<string, { provider: (typeof providers)[number]; rate: number }>();
  providers.forEach((p, i) => {
    const rate = rates[i];
    if (rate) out.set(String(p._id), { provider: p, rate });
  });
  return out;
}
