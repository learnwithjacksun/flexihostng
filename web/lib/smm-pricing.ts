import { withMarkupKobo } from "@/lib/providers/registry";

type P = { markupPercent?: number | null; currencyRate?: number | null; fixedMarkupKobo?: number | null };
type S = { rate: number; priceOverrideKobo?: number | null; fixedMarkupKobo?: number | null };

/**
 * User-facing price per 1000 in kobo (override wins). Server-side only source of truth.
 * A service's own fixed markup replaces the provider's when set.
 */
export const per1000Kobo = (s: S, p: P) =>
  s.priceOverrideKobo != null
    ? s.priceOverrideKobo
    : withMarkupKobo(s.rate, { ...p, fixedMarkupKobo: s.fixedMarkupKobo ?? p.fixedMarkupKobo });

export const smmPriceKobo = (s: S, p: P, quantity: number) =>
  Math.ceil((per1000Kobo(s, p) * quantity) / 1000);
