import { z } from "zod";
import { CURRENCY_RE, effectiveCurrency } from "@/lib/fx";
import { ADAPTERS, type Provider } from "@/models/provider";

export const providerBody = z.object({
  name: z.string().trim().min(1).max(80),
  kind: z.enum(["smm", "numbers", "accounts"]),
  adapter: z.enum(ADAPTERS),
  baseUrl: z.url(),
  apiKey: z.string().trim().min(1),
  markupPercent: z.number().min(0).max(1000),
  fixedMarkupKobo: z.number().int().min(0).max(100_000_000).optional(),
  /** The currency the provider's API prices in. Its NGN rate is set under Settings → Exchange rates. */
  currency: z.string().trim().toUpperCase().regex(CURRENCY_RE, "Pick the currency the provider prices in"),
  active: z.boolean().optional(),
});

/** Secrets never leave the server: the API key is never included. */
export const providerView = (p: InstanceType<typeof Provider>) => ({
  id: String(p._id),
  name: p.name,
  kind: p.kind,
  adapter: p.adapter,
  baseUrl: p.baseUrl,
  markupPercent: p.markupPercent,
  fixedMarkupKobo: p.fixedMarkupKobo ?? 0,
  currency: effectiveCurrency(p),
  active: p.active,
  keyHint: p.keyHint ?? null,
  lastTest: (p.lastTest as { ok: boolean; at: string; message: string; balance?: number; currency?: string | null } | undefined) ?? null,
});
