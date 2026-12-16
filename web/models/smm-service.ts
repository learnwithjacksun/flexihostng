import mongoose, { type InferSchemaType, type Model } from "mongoose";

const smmServiceSchema = new mongoose.Schema(
  {
    providerId: { type: mongoose.Schema.Types.ObjectId, ref: "Provider", required: true, index: true },
    externalId: { type: String, required: true },
    name: { type: String, required: true },
    category: { type: String, default: "Other", index: true },
    rate: { type: Number, required: true }, // provider currency per 1000
    min: { type: Number, default: 1 },
    max: { type: Number, default: 1 },
    /** The panel's service type ("Default", "Custom Comments", "Package"…). Only "Default" can be sold (smmTypeSupported). */
    type: { type: String },
    enabled: { type: Boolean, default: true },
    /** Final NGN price per 1000 (kobo). When set it replaces rate x currency x markup. */
    priceOverrideKobo: { type: Number, min: 0 },
    /** Flat markup per 1000 (kobo). When set it replaces the provider's fixed markup for this service. */
    fixedMarkupKobo: { type: Number, min: 0 },
  },
  { timestamps: true },
);
smmServiceSchema.index({ providerId: 1, externalId: 1 }, { unique: true });

export type SmmServiceDoc = InferSchemaType<typeof smmServiceSchema>;

export const SmmService: Model<SmmServiceDoc> =
  (mongoose.models.SmmService as Model<SmmServiceDoc>) ||
  mongoose.model<SmmServiceDoc>("SmmService", smmServiceSchema);
