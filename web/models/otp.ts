import mongoose, { type InferSchemaType, type Model } from "mongoose";

const otpSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  codeHash: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  lastSentAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
});

export type OtpDoc = InferSchemaType<typeof otpSchema>;

export const Otp: Model<OtpDoc> =
  (mongoose.models.Otp as Model<OtpDoc>) || mongoose.model<OtpDoc>("Otp", otpSchema);
