import { connectDB } from "@/lib/mongodb";
import { Setting } from "@/models/setting";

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

export const REFERRAL_TRIGGERS = ["signup", "topup", "first_purchase"] as const;
export type ReferralTrigger = (typeof REFERRAL_TRIGGERS)[number];
export const COMMISSION_BASES = ["topup", "purchase"] as const;
export type CommissionBasis = (typeof COMMISSION_BASES)[number];

export type ReferralSettings = {
  enabled: boolean;
  /** When the referrer is paid: the invited person signs up, tops up at least minTopupNaira, or makes a first purchase. */
  trigger: ReferralTrigger;
  /** Paid to the referrer, once per invited person. */
  referrerBonusNaira: number;
  /** Extra welcome bonus for the invited person, on top of the sign-up bonus. 0 = none. */
  refereeBonusNaira: number;
  /** Only for the "topup" trigger. */
  minTopupNaira: number;

  // ---- Percentage commission (on top of the fixed reward) ----
  /** % of what each invited person tops up or spends, paid to their referrer. 0 = off. A user's partner rate overrides it. */
  commissionPercent: number;
  /** "topup": on each successful top-up. "purchase": on each finished order, after any refund. */
  commissionBasis: CommissionBasis;
  /** Only for this many days after the invited person signed up. 0 = for as long as they use the site. */
  commissionDays: number;
  /** Most a referrer can earn in commission from one invited person. 0 = no limit. */
  commissionCapNaira: number;

  // ---- Bonus for the invited person ----
  /** % extra on the invited person's first top-up. 0 = none. A referrer's partner rate overrides it. */
  firstTopupBonusPercent: number;
  /** Most that bonus can be. 0 = no limit. */
  firstTopupBonusCapNaira: number;
};

export const DEFAULT_REFERRAL_SETTINGS: ReferralSettings = {
  enabled: true,
  trigger: "topup",
  referrerBonusNaira: 500,
  refereeBonusNaira: 0,
  minTopupNaira: 1000,
  commissionPercent: 0,
  commissionBasis: "topup",
  commissionDays: 90,
  commissionCapNaira: 0,
  firstTopupBonusPercent: 0,
  firstTopupBonusCapNaira: 0,
};

let referralCache: { at: number; value: ReferralSettings } | null = null;

const num = (v: unknown, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};

export async function getReferralSettings(): Promise<ReferralSettings> {
  if (referralCache && Date.now() - referralCache.at < 30_000) return referralCache.value;
  await connectDB();
  const row = await Setting.findOne({ key: "referral" }).lean();
  const v = (row?.value ?? {}) as Partial<ReferralSettings>;
  const d = DEFAULT_REFERRAL_SETTINGS;
  const value: ReferralSettings = {
    enabled: typeof v.enabled === "boolean" ? v.enabled : d.enabled,
    trigger: REFERRAL_TRIGGERS.includes(v.trigger as ReferralTrigger) ? (v.trigger as ReferralTrigger) : d.trigger,
    referrerBonusNaira: num(v.referrerBonusNaira, d.referrerBonusNaira),
    refereeBonusNaira: num(v.refereeBonusNaira, d.refereeBonusNaira),
    minTopupNaira: num(v.minTopupNaira, d.minTopupNaira),
    commissionPercent: Math.min(num(v.commissionPercent, d.commissionPercent), 50),
    commissionBasis: COMMISSION_BASES.includes(v.commissionBasis as CommissionBasis) ? (v.commissionBasis as CommissionBasis) : d.commissionBasis,
    commissionDays: Math.floor(num(v.commissionDays, d.commissionDays)),
    commissionCapNaira: num(v.commissionCapNaira, d.commissionCapNaira),
    firstTopupBonusPercent: Math.min(num(v.firstTopupBonusPercent, d.firstTopupBonusPercent), 100),
    firstTopupBonusCapNaira: num(v.firstTopupBonusCapNaira, d.firstTopupBonusCapNaira),
  };
  referralCache = { at: Date.now(), value };
  return value;
}

export async function setReferralSettings(value: ReferralSettings) {
  await connectDB();
  await Setting.updateOne({ key: "referral" }, { $set: { value } }, { upsert: true });
  referralCache = null;
}
