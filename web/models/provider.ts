import mongoose, { type InferSchemaType, type Model } from "mongoose";

export const ADAPTERS = ["smm-v2", "youngpg-accounts", "youngpg-numbers"] as const;

const providerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    kind: { type: String, enum: ["smm", "numbers", "accounts"], required: true },
    adapter: { type: String, enum: ADAPTERS, required: true },
    baseUrl: { type: String, required: true, trim: true },
    apiKeyEnc: { type: String, required: true }, // AES-GCM encrypted, never sent to the client
    keyHint: { type: String }, // last 4 chars of the key, for display only
    lastTest: { type: mongoose.Schema.Types.Mixed }, // { ok, at, message } of the last connection test
    markupPercent: { type: Number, default: 20, min: 0 },
    /** Flat markup in kobo added after the % markup: per number, per account, or per 1000 for SMM. */
    fixedMarkupKobo: { type: Number, default: 0, min: 0 },
    /**
     * ISO code of the currency the provider's API prices in (NGN, USD, VND…). Its NGN rate comes from
     * the admin's exchange-rate settings (lib/fx.ts). No schema default on purpose: older records without
     * it are resolved by effectiveCurrency() from their legacy currencyRate.
     */
    currency: { type: String, uppercase: true, trim: true, match: /^[A-Z]{3}$/ },
    /** Legacy (before `currency`): NGN per 1 unit. Only read to work out the currency of older records. */
    currencyRate: { type: Number, default: 1, min: 0 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export type ProviderDoc = InferSchemaType<typeof providerSchema>;

export const Provider: Model<ProviderDoc> =
  (mongoose.models.Provider as Model<ProviderDoc>) ||
  mongoose.model<ProviderDoc>("Provider", providerSchema);
