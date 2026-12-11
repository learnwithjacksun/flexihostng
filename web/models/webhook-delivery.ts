import mongoose, { type InferSchemaType, type Model } from "mongoose";

/**
 * Outbox + delivery log. Each event is one row; the dispatcher claims due rows with a short lease
 * (lockedUntil) so concurrent runs never send the same event twice. Rows expire after 30 days.
 */
const webhookDeliverySchema = new mongoose.Schema(
  {
    eventId: { type: String, required: true, unique: true }, // evt_...
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: { type: String, required: true },
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: "Order" },
    payload: { type: mongoose.Schema.Types.Mixed, required: true },
    status: { type: String, enum: ["pending", "delivered", "failed"], default: "pending" },
    attempts: { type: Number, default: 0 },
    nextAttemptAt: { type: Date, default: Date.now },
    lockedUntil: { type: Date },
    lastStatusCode: { type: Number },
    lastError: { type: String },
    deliveredAt: { type: Date },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { timestamps: true },
);
webhookDeliverySchema.index({ status: 1, nextAttemptAt: 1 });
webhookDeliverySchema.index({ userId: 1, createdAt: -1 });

export type WebhookDeliveryDoc = InferSchemaType<typeof webhookDeliverySchema>;

export const WebhookDelivery: Model<WebhookDeliveryDoc> =
  (mongoose.models.WebhookDelivery as Model<WebhookDeliveryDoc>) ||
  mongoose.model<WebhookDeliveryDoc>("WebhookDelivery", webhookDeliverySchema);
