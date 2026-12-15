import mongoose, { type InferSchemaType, type Model } from "mongoose";
import { TUTORIAL_SERVICES } from "@/lib/tutorials";

const tutorialSchema = new mongoose.Schema(
  {
    service: { type: String, enum: TUTORIAL_SERVICES, required: true },
    title: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
    videoId: { type: String, required: true }, // YouTube id parsed from the url
    order: { type: Number, default: 0 },
    enabled: { type: Boolean, default: true },
  },
  { timestamps: true },
);
tutorialSchema.index({ service: 1, order: 1 });

export type TutorialDoc = InferSchemaType<typeof tutorialSchema>;

export const Tutorial: Model<TutorialDoc> =
  (mongoose.models.Tutorial as Model<TutorialDoc>) || mongoose.model<TutorialDoc>("Tutorial", tutorialSchema);
