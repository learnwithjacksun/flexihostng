import mongoose, { type InferSchemaType, type Model } from "mongoose";

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true }, // E.164, e.g. +2348012345678
    balance: { type: Number, default: 0, min: 0 }, // wallet balance in kobo (integer)
    role: { type: String, enum: ["user", "admin"], default: "user" },
    suspended: { type: Boolean, default: false },
    telegramId: { type: String, unique: true, sparse: true }, // set when linked via the bot; unset (never null) to unlink
    whatsappId: { type: String, unique: true, sparse: true }, // WhatsApp chat id (…@c.us / …@lid), same rules as telegramId
    signupBonusKobo: { type: Number, min: 0 }, // sign-up bonus credited when the account was created (info only)
    apiEnabled: { type: Boolean, default: true }, // admin switch for this user's developer API access
    // ---- Referrals (lib/referrals.ts) ----
    referralCode: { type: String, unique: true, sparse: true, uppercase: true, trim: true }, // created the first time it's needed
    referredBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true }, // only ever set when the account is created
    referralRewardedAt: { type: Date }, // set once, when the referrer was paid for this user
    referralRewardKobo: { type: Number, min: 0 }, // what the referrer earned for this user
    referralWelcomeKobo: { type: Number, min: 0 }, // extra welcome bonus this user got for using a code (info only)
    referralCommissionKobo: { type: Number, min: 0 }, // total % commission their referrer has earned from this user (for the cap)
    referralTopupBonusAt: { type: Date }, // set once, at this user's first top-up after being referred
    referralTopupBonusKobo: { type: Number, min: 0 }, // the % bonus they got on that first top-up
    // Partner (influencer) rates for people this user invites. Unset = the default in Admin → Settings.
    partnerCommissionPercent: { type: Number, min: 0, max: 50 },
    partnerTopupBonusPercent: { type: Number, min: 0, max: 100 },
    partner: { type: Boolean, index: true }, // an influencer: people who use their code get the locked bonus
    partnerLockedBonusNaira: { type: Number, min: 0 }, // their own locked bonus amount; unset = the default
    partnerUnlockTargetNaira: { type: Number, min: 0 }, // their own unlock target; unset = the default
    // Locked bonus from an influencer's code, recorded at sign-up (lib/referrals.ts checkLockedBonus).
    lockedBonusKobo: { type: Number, min: 0 },
    lockedBonusTargetKobo: { type: Number, min: 0 },
    lockedBonusBasis: { type: String, enum: ["spend", "topup"] },
    lockedBonusUnlockedAt: { type: Date },
  },
  { timestamps: true },
);

export type UserDoc = InferSchemaType<typeof userSchema>;

export const User: Model<UserDoc> =
  (mongoose.models.User as Model<UserDoc>) || mongoose.model<UserDoc>("User", userSchema);
