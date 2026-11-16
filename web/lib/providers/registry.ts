import { decrypt } from "@/lib/crypto";
import { connectDB } from "@/lib/mongodb";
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
    currencyRate: p.currencyRate ?? 1,
  };
}

export const smmClient = (p: ProviderLike): SmmClient => smmV2(configOf(p));
export const numbersClient = (p: ProviderLike): NumbersClient => youngpgNumbers(configOf(p));
export const accountsClient = (p: ProviderLike): AccountsClient => youngpgAccounts(configOf(p));

/** The single active provider used for numbers/accounts. */
export async function activeProvider(kind: "numbers" | "accounts") {
  await connectDB();
  const p = await Provider.findOne({ kind, active: true }).sort({ createdAt: 1 });
  if (!p) throw new Response(JSON.stringify({ error: "This service is not available right now" }), { status: 503, headers: { "Content-Type": "application/json" } });
  return p;
}

/** Price with markup applied, in kobo (input is provider currency amount). */
export const withMarkupKobo = (providerAmount: number, p: { markupPercent?: number | null; currencyRate?: number | null }) =>
  Math.ceil(providerAmount * (p.currencyRate ?? 1) * (1 + (p.markupPercent ?? 0) / 100) * 100);
