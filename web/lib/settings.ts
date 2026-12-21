import { connectDB } from "@/lib/mongodb";
import { Setting } from "@/models/setting";
import { sanitizeReferralSettings, type ReferralSettings } from "@/lib/referral-rules";

export const DEFAULT_MIN_TOPUP = 500;
export const DEFAULT_MAX_TOPUP = 1_000_000;

export async function getTopupLimits() {
  await connectDB();
  const rows = await Setting.find({ key: { $in: ["minTopupNaira", "maxTopupNaira"] } }).lean();
  const get = (k: string, d: number) => {
    const v = Number(rows.find((r) => r.key === k)?.value);
    return Number.isFinite(v) && v > 0 ? v : d;
  };
  return { min: get("minTopupNaira", DEFAULT_MIN_TOPUP), max: get("maxTopupNaira", DEFAULT_MAX_TOPUP) };
}

// ---- Sign-up bonus ----

export const DEFAULT_SIGNUP_BONUS_NAIRA = 100;

let bonusCache: { at: number; kobo: number } | null = null;

/** Wallet credit (kobo) given to every new account. 0 turns it off. Read on every sign-in, so cached briefly. */
export async function getSignupBonusKobo(): Promise<number> {
  if (bonusCache && Date.now() - bonusCache.at < 15_000) return bonusCache.kobo;
  await connectDB();
  const row = await Setting.findOne({ key: "signupBonusNaira" }).lean();
  const naira = row ? Number(row.value) : DEFAULT_SIGNUP_BONUS_NAIRA;
  const kobo = Number.isFinite(naira) && naira > 0 ? Math.round(naira * 100) : 0;
  bonusCache = { at: Date.now(), kobo };
  return kobo;
}

export async function setSignupBonusNaira(naira: number) {
  await connectDB();
  await Setting.updateOne({ key: "signupBonusNaira" }, { $set: { value: naira } }, { upsert: true });
  bonusCache = null;
}

// ---- Developer API ----

export const DEFAULT_API_RATE_LIMIT = 120; // requests per minute per key

export type ApiSettings = { enabled: boolean; rateLimitPerMin: number };

// Read on every API request, so keep it in memory briefly (per server instance).
let apiCache: { at: number; value: ApiSettings } | null = null;

export async function getApiSettings(): Promise<ApiSettings> {
  if (apiCache && Date.now() - apiCache.at < 30_000) return apiCache.value;
  await connectDB();
  const rows = await Setting.find({ key: { $in: ["apiEnabled", "apiRateLimitPerMin"] } }).lean();
  const enabledRow = rows.find((r) => r.key === "apiEnabled");
  const limit = Number(rows.find((r) => r.key === "apiRateLimitPerMin")?.value);
  const value = {
    enabled: enabledRow ? enabledRow.value !== false : true,
    rateLimitPerMin: Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : DEFAULT_API_RATE_LIMIT,
  };
  apiCache = { at: Date.now(), value };
  return value;
}

export async function setApiSettings(value: ApiSettings) {
  await connectDB();
  await Promise.all([
    Setting.updateOne({ key: "apiEnabled" }, { $set: { value: value.enabled } }, { upsert: true }),
    Setting.updateOne({ key: "apiRateLimitPerMin" }, { $set: { value: value.rateLimitPerMin } }, { upsert: true }),
  ]);
  apiCache = null;
}

// ---- Referrals ----
// Types, defaults and cleaning live in lib/referral-rules.ts (browser-safe, for the admin preview).

export {
  COMMISSION_BASES,
  DEFAULT_REFERRAL_SETTINGS,
  REFERRAL_TRIGGERS,
  UNLOCK_BASES,
  type CommissionBasis,
  type ReferralSettings,
  type ReferralTrigger,
  type UnlockBasis,
} from "@/lib/referral-rules";

let referralCache: { at: number; value: ReferralSettings } | null = null;

export async function getReferralSettings(): Promise<ReferralSettings> {
  if (referralCache && Date.now() - referralCache.at < 30_000) return referralCache.value;
  await connectDB();
  const row = await Setting.findOne({ key: "referral" }).lean();
  const value = sanitizeReferralSettings(row?.value);
  referralCache = { at: Date.now(), value };
  return value;
}

export async function setReferralSettings(value: ReferralSettings) {
  await connectDB();
  await Setting.updateOne({ key: "referral" }, { $set: { value } }, { upsert: true });
  referralCache = null;
}
