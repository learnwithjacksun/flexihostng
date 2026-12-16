/** Currency codes and rules shared by the server and the admin screens (no server imports here). */

export const CURRENCY_RE = /^[A-Z]{3}$/;

/** Offered first when an admin picks a provider's pricing currency; any other ISO code can be typed. */
export const CURRENCY_CHOICES = ["NGN", "USD", "EUR", "GBP", "VND", "INR"] as const;

/** The currency a provider's API prices in. Older records had only `currencyRate`: >1 meant a foreign (USD) panel. */
export function effectiveCurrency(p: { currency?: string | null; currencyRate?: number | null }): string {
  if (p.currency && CURRENCY_RE.test(p.currency)) return p.currency;
  return (p.currencyRate ?? 1) > 1 ? "USD" : "NGN";
}
