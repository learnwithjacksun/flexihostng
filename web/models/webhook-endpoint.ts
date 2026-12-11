import mongoose, { type InferSchemaType, type Model } from "mongoose";

/** A user's webhook destination (one per user). The signing secret is stored encrypted. */
const webhookEndpointSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    url: { type: String, required: true, trim: true },
    secretEnc: { type: String, required: true },
    secretHint: { type: String, required: true },
    events: { type: [String], default: [] },
    enabled: { type: Boolean, default: true },
    consecutiveFailures: { type: Number, default: 0 },
    disabledReason: { type: String },
    lastSuccessAt: { type: Date },
    lastFailureAt: { type: Date },
  },
  { timestamps: true },
);

export type WebhookEndpointDoc = InferSchemaType<typeof webhookEndpointSchema>;

export const WebhookEndpoint: Model<WebhookEndpointDoc> =
  (mongoose.models.WebhookEndpoint as Model<WebhookEndpointDoc>) ||
  mongoose.model<WebhookEndpointDoc>("WebhookEndpoint", webhookEndpointSchema);
