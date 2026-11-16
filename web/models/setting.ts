import mongoose, { type InferSchemaType, type Model } from "mongoose";

const schema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  value: { type: mongoose.Schema.Types.Mixed },
});

export type SettingDoc = InferSchemaType<typeof schema>;

export const Setting: Model<SettingDoc> =
  (mongoose.models.Setting as Model<SettingDoc>) || mongoose.model<SettingDoc>("Setting", schema);
