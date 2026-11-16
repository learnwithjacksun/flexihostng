import { withMarkupKobo } from "@/lib/providers/registry";

type P = { markupPercent?: number | null; currencyRate?: number | null };
type S = { rate: number; priceOverrideKobo?: number | null };

/** User-facing price per 1000 in kobo (override wins). Server-side only source of truth. */
export const per1000Kobo = (s: S, p: P) =>
  s.priceOverrideKobo != null ? s.priceOverrideKobo : withMarkupKobo(s.rate, p);

export const smmPriceKobo = (s: S, p: P, quantity: number) =>
  Math.ceil((per1000Kobo(s, p) * quantity) / 1000);
