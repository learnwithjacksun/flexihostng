import mongoose, { type InferSchemaType, type Model } from "mongoose";

/** Developer API key. Only a SHA-256 hash is stored; the full key is shown to the user once. */
const apiKeySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    prefix: { type: String, required: true }, // e.g. "fh_live_ab12", safe to display
    hash: { type: String, required: true, unique: true },
    hint: { type: String, required: true }, // last 4 characters
    lastUsedAt: { type: Date },
    revokedAt: { type: Date },
  },
  { timestamps: true },
);

export type ApiKeyDoc = InferSchemaType<typeof apiKeySchema>;

export const ApiKey: Model<ApiKeyDoc> =
  (mongoose.models.ApiKey as Model<ApiKeyDoc>) || mongoose.model<ApiKeyDoc>("ApiKey", apiKeySchema);
