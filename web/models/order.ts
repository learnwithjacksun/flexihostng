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
  },
  { timestamps: true },
);

export type OrderDoc = InferSchemaType<typeof orderSchema>;

export const Order: Model<OrderDoc> =
  (mongoose.models.Order as Model<OrderDoc>) || mongoose.model<OrderDoc>("Order", orderSchema);
