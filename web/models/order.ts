import mongoose, { type InferSchemaType, type Model } from "mongoose";

const orderSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    kind: { type: String, enum: ["smm", "numbers", "accounts"], required: true },
    providerId: { type: mongoose.Schema.Types.ObjectId, ref: "Provider" },
    reference: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    quantity: { type: Number, default: 1 },
    price: { type: Number, required: true }, // kobo charged to the user
    status: {
      type: String,
      enum: ["processing", "active", "completed", "failed", "refunded", "review"],
      default: "processing",
    },
    externalId: { type: String },
    /** Non-sensitive details (link, phone, code, provider status…). */
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
    /** Encrypted delivered credentials (accounts). */
    secretEnc: { type: String },
    refunded: { type: Boolean, default: false },
    error: { type: String },
    botNotifiedAt: { type: Date }, // the Telegram bot has told the user the outcome
    waNotifiedAt: { type: Date }, // the WhatsApp bot has told the user the outcome
    /** Where the order was placed ("bot" is the Telegram bot). */
    source: { type: String, enum: ["web", "bot", "whatsapp", "api"], default: "web" },
    /** Caller's idempotency key (API `Idempotency-Key`): one order per user per key. */
    clientRef: { type: String },
    apiKeyId: { type: mongoose.Schema.Types.ObjectId, ref: "ApiKey" },
    /** Last time the background scheduler polled the provider for this order. */
    lastSyncedAt: { type: Date },
  },
  { timestamps: true },
);
orderSchema.index({ userId: 1, clientRef: 1 }, { unique: true, partialFilterExpression: { clientRef: { $type: "string" } } });
orderSchema.index({ status: 1, kind: 1, lastSyncedAt: 1 });

export type OrderDoc = InferSchemaType<typeof orderSchema>;

export const Order: Model<OrderDoc> =
  (mongoose.models.Order as Model<OrderDoc>) || mongoose.model<OrderDoc>("Order", orderSchema);
