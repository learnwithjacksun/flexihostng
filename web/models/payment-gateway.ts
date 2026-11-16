import mongoose, { type InferSchemaType, type Model } from "mongoose";

const schema = new mongoose.Schema(
  {
    gateway: { type: String, enum: ["paystack", "korapay", "questpay"], required: true, unique: true },
    enabled: { type: Boolean, default: true },
    secretEnc: { type: String }, // AES-GCM encrypted, never sent to the client
    secretHint: { type: String }, // last 4 chars, for display only
    baseUrl: { type: String, trim: true }, // Questpay
    updatedBy: { type: String },
  },
  { timestamps: true },
);

export type PaymentGatewayDoc = InferSchemaType<typeof schema>;

export const PaymentGatewayConfig: Model<PaymentGatewayDoc> =
  (mongoose.models.PaymentGatewayConfig as Model<PaymentGatewayDoc>) ||
  mongoose.model<PaymentGatewayDoc>("PaymentGatewayConfig", schema);
