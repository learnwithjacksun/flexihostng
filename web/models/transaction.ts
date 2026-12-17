import mongoose, { type InferSchemaType, type Model } from "mongoose";

const transactionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: { type: String, enum: ["topup", "purchase", "refund", "admin_credit", "admin_debit", "bonus", "referral"], required: true },
    status: { type: String, enum: ["pending", "success", "failed"], default: "pending" },
    amount: { type: Number, required: true, min: 0 }, // kobo
    gateway: { type: String, enum: ["paystack", "korapay", "questpay"] },
    reference: { type: String, required: true, unique: true },
    description: { type: String },
    meta: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: true },
);

export type TransactionDoc = InferSchemaType<typeof transactionSchema>;

export const Transaction: Model<TransactionDoc> =
  (mongoose.models.Transaction as Model<TransactionDoc>) ||
  mongoose.model<TransactionDoc>("Transaction", transactionSchema);
