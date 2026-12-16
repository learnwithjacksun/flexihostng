import { decrypt } from "@/lib/crypto";
import { effectiveCurrency, ngnPerUnit } from "@/lib/fx";
import { connectDB } from "@/lib/mongodb";
import { OrderError } from "@/lib/orders/errors";
import { Provider, type ProviderDoc } from "@/models/provider";
import { smmV2 } from "./smm-v2";
import { youngpgAccounts } from "./youngpg-accounts";
import { youngpgNumbers } from "./youngpg-numbers";
import type { AccountsClient, NumbersClient, ProviderConfig, SmmClient } from "./types";

type ProviderLike = ProviderDoc & { _id: unknown };

export function configOf(p: ProviderLike): ProviderConfig {
  return {
    id: String(p._id),
    name: p.name,
    baseUrl: p.baseUrl,
    apiKey: decrypt(p.apiKeyEnc),
    markupPercent: p.markupPercent ?? 0,
    fixedMarkupKobo: p.fixedMarkupKobo ?? 0,
  };
}

export const smmClient = (p: ProviderLike): SmmClient => smmV2(configOf(p));
export const numbersClient = (p: ProviderLike): NumbersClient => youngpgNumbers(configOf(p));
export const accountsClient = (p: ProviderLike): AccountsClient => youngpgAccounts(configOf(p));

/** The single active provider used for numbers/accounts. */
export async function activeProvider(kind: "numbers" | "accounts") {
  await connectDB();
  const p = await Provider.findOne({ kind, active: true }).sort({ createdAt: 1 });
  if (!p) throw new OrderError("service_unavailable", "This service is not available right now", 503);
  return p;
}

/** NGN per 1 unit of the provider's pricing currency, or null when no usable rate exists. */
export const providerRate = (p: { currency?: string | null; currencyRate?: number | null }) => ngnPerUnit(effectiveCurrency(p));

/** Like providerRate, but a provider without a usable rate can't sell anything: never price with a guess. */
export async function requireRate(p: { currency?: string | null; currencyRate?: number | null }) {
  const rate = await providerRate(p);
  if (!rate) throw new OrderError("service_unavailable", "This service is not available right now", 503);
  return rate;
}

/**
 * Price with markup applied, in kobo. `providerAmount` is in the provider's currency and
 * `ngnRate` is NGN per 1 unit of it (from providerRate). The % markup first, then the flat
 * fixed markup on top (per number / per account / per 1000 for SMM).
 */
export const withMarkupKobo = (
  providerAmount: number,
  p: { markupPercent?: number | null; fixedMarkupKobo?: number | null },
  ngnRate: number,
) =>
  Math.ceil(providerAmount * ngnRate * (1 + (p.markupPercent ?? 0) / 100) * 100) +
  Math.max(0, Math.round(p.fixedMarkupKobo ?? 0));
