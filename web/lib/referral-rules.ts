/**
 * Referral settings, their defaults, and the rules in plain words. Safe for the browser (no database code),
 * so the admin page can preview exactly what users will read. Server code imports these via lib/settings.ts
 * and lib/referrals.ts.
 */

export const REFERRAL_TRIGGERS = ["signup", "topup", "first_purchase"] as const;
export type ReferralTrigger = (typeof REFERRAL_TRIGGERS)[number];

/** What the % commission is paid on: the first deposit only, every deposit, or every completed order. */
export const COMMISSION_BASES = ["first_topup", "topup", "purchase"] as const;
export type CommissionBasis = (typeof COMMISSION_BASES)[number];

/** What counts towards unlocking an influencer's locked bonus. */
export const UNLOCK_BASES = ["spend", "topup"] as const;
export type UnlockBasis = (typeof UNLOCK_BASES)[number];

export type ReferralSettings = {
  enabled: boolean;

  // ---- Fixed reward for the referrer ----
  /** When the referrer is paid: the invited person signs up, tops up at least minTopupNaira, or makes a first purchase. */
  trigger: ReferralTrigger;
  /** Paid to the referrer, once per invited person. 0 = off. */
  referrerBonusNaira: number;
  /** Only for the "topup" trigger. */
  minTopupNaira: number;

  // ---- Percentage commission for the referrer ----
  /** % of what each invited person deposits or spends. 0 = off. An influencer's own rate overrides it. */
  commissionPercent: number;
  commissionBasis: CommissionBasis;
  /** Ongoing bases only: for this many days after the invited person signed up. 0 = forever. */
  commissionDays: number;
  /** Most a referrer can earn in commission from one invited person. 0 = no limit. */
  commissionCapNaira: number;

  // ---- For the invited person (normal codes) ----
  /** Instant welcome bonus, on top of the sign-up bonus. 0 = none. Influencer codes give the locked bonus instead. */
  refereeBonusNaira: number;
  /** % extra on the invited person's first top-up. 0 = none. An influencer's own rate overrides it. */
  firstTopupBonusPercent: number;
  /** Most that bonus can be. 0 = no limit. */
  firstTopupBonusCapNaira: number;

  // ---- Influencer codes ----
  /** Bonus for people who sign up with an influencer's code, locked until they reach influencerUnlockNaira. */
  influencerBonusNaira: number;
  /** How much they must spend or deposit (unlockBasis) before the bonus can be used. 0 = usable straight away. */
  influencerUnlockNaira: number;
  unlockBasis: UnlockBasis;
};

export const DEFAULT_REFERRAL_SETTINGS: ReferralSettings = {
  enabled: true,
  trigger: "topup",
  referrerBonusNaira: 500,
  minTopupNaira: 1000,
  commissionPercent: 0,
  commissionBasis: "first_topup",
  commissionDays: 90,
  commissionCapNaira: 0,
  refereeBonusNaira: 0,
  firstTopupBonusPercent: 0,
  firstTopupBonusCapNaira: 0,
  influencerBonusNaira: 1000,
  influencerUnlockNaira: 10_000,
  unlockBasis: "spend",
};

const num = (v: unknown, fallback: number, max = Infinity) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : fallback;
};

/** Whatever is stored, cleaned up and completed with the defaults. */
export function sanitizeReferralSettings(raw: unknown): ReferralSettings {
  const v = (raw ?? {}) as Partial<ReferralSettings>;
  const d = DEFAULT_REFERRAL_SETTINGS;
  return {
    enabled: typeof v.enabled === "boolean" ? v.enabled : d.enabled,
    trigger: REFERRAL_TRIGGERS.includes(v.trigger as ReferralTrigger) ? (v.trigger as ReferralTrigger) : d.trigger,
    referrerBonusNaira: num(v.referrerBonusNaira, d.referrerBonusNaira),
    minTopupNaira: num(v.minTopupNaira, d.minTopupNaira),
    commissionPercent: num(v.commissionPercent, d.commissionPercent, 50),
    commissionBasis: COMMISSION_BASES.includes(v.commissionBasis as CommissionBasis) ? (v.commissionBasis as CommissionBasis) : d.commissionBasis,
    commissionDays: Math.floor(num(v.commissionDays, d.commissionDays)),
    commissionCapNaira: num(v.commissionCapNaira, d.commissionCapNaira),
    refereeBonusNaira: num(v.refereeBonusNaira, d.refereeBonusNaira),
    firstTopupBonusPercent: num(v.firstTopupBonusPercent, d.firstTopupBonusPercent, 100),
    firstTopupBonusCapNaira: num(v.firstTopupBonusCapNaira, d.firstTopupBonusCapNaira),
    influencerBonusNaira: num(v.influencerBonusNaira, d.influencerBonusNaira),
    influencerUnlockNaira: num(v.influencerUnlockNaira, d.influencerUnlockNaira),
    unlockBasis: UNLOCK_BASES.includes(v.unlockBasis as UnlockBasis) ? (v.unlockBasis as UnlockBasis) : d.unlockBasis,
  };
}

export const naira = (n: number) => `₦${n.toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
export const pct = (n: number) => `${n.toLocaleString("en-NG", { maximumFractionDigits: 2 })}%`;

/** A referrer's influencer settings, from their admin page. Unset numbers = the defaults. */
export type PartnerRates = {
  partner?: boolean | null;
  partnerCommissionPercent?: number | null;
  partnerTopupBonusPercent?: number | null;
  partnerLockedBonusNaira?: number | null;
  partnerUnlockTargetNaira?: number | null;
};

const pick = (v: number | null | undefined, d: number) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : d);

/** The rates and bonuses that apply to people this referrer invites. */
export function ratesFor(s: ReferralSettings, referrer?: PartnerRates | null) {
  const influencer = !!referrer?.partner;
  return {
    influencer,
    commissionPercent: pick(referrer?.partnerCommissionPercent, s.commissionPercent),
    topupBonusPercent: pick(referrer?.partnerTopupBonusPercent, s.firstTopupBonusPercent),
    /** Influencer codes only: the locked bonus and what unlocks it. */
    lockedBonusNaira: influencer ? pick(referrer?.partnerLockedBonusNaira, s.influencerBonusNaira) : 0,
    unlockTargetNaira: influencer ? pick(referrer?.partnerUnlockTargetNaira, s.influencerUnlockNaira) : 0,
  };
}

/** `percent` of `kobo`, rounded down, and never more than `capKobo` when a cap is set (0 = none). */
export function percentOf(kobo: number, percent: number, capKobo = 0) {
  if (!(kobo > 0) || !(percent > 0)) return 0;
  const v = Math.floor((kobo * percent) / 100);
  return capKobo > 0 ? Math.min(v, capKobo) : v;
}

/** How far someone is towards unlocking their bonus (kobo), clamped to the target. */
export function unlockProgress(doneKobo: number, targetKobo: number) {
  const done = Math.max(0, Math.min(doneKobo, targetKobo));
  return { doneKobo: done, leftKobo: targetKobo - done, ratio: targetKobo > 0 ? done / targetKobo : 1, unlocked: done >= targetKobo };
}

export const unlockVerb = (basis: UnlockBasis) => (basis === "spend" ? "spend" : "deposit");

/** The rules in plain words, for the referrals page, the bots and the admin preview. Pass the referrer for their own rates. */
export function describeRules(s: ReferralSettings, referrer?: PartnerRates | null) {
  const r = ratesFor(s, referrer);
  const when =
    s.trigger === "signup"
      ? "sign up"
      : s.trigger === "topup"
        ? s.minTopupNaira > 0
          ? `top up ${naira(s.minTopupNaira)} or more`
          : "make their first top-up"
        : "make their first purchase";

  const fixed = s.referrerBonusNaira > 0 ? `Earn ${naira(s.referrerBonusNaira)} for each person you invite, once they ${when}.` : "";
  let commission = "";
  if (r.commissionPercent > 0) {
    const ongoing = s.commissionBasis !== "first_topup";
    const what = s.commissionBasis === "first_topup" ? "their first deposit" : s.commissionBasis === "topup" ? "every deposit they make" : "everything they buy";
    const limits = [
      ongoing && s.commissionDays > 0 ? `for their first ${s.commissionDays} days` : "",
      s.commissionCapNaira > 0 ? `up to ${naira(s.commissionCapNaira)}${fixed ? " per person" : ""}` : "",
    ].filter(Boolean);
    const rest = `${pct(r.commissionPercent)} of ${what}${limits.length ? `, ${limits.join(", ")}` : ""}.`;
    commission = fixed ? `Plus ${rest}` : `For each person you invite, earn ${rest}`;
  }

  let welcome = "";
  if (r.influencer && r.lockedBonusNaira > 0) {
    welcome =
      r.unlockTargetNaira > 0
        ? `a ${naira(r.lockedBonusNaira)} bonus, unlocked once they ${unlockVerb(s.unlockBasis)} ${naira(r.unlockTargetNaira)}`
        : `a ${naira(r.lockedBonusNaira)} welcome bonus`;
  } else if (!r.influencer && s.refereeBonusNaira > 0) {
    welcome = `an extra ${naira(s.refereeBonusNaira)} welcome bonus`;
  }
  const gifts = [
    welcome,
    r.topupBonusPercent > 0
      ? `${pct(r.topupBonusPercent)} extra on their first top-up${s.firstTopupBonusCapNaira > 0 ? ` (up to ${naira(s.firstTopupBonusCapNaira)})` : ""}`
      : "",
  ].filter(Boolean);

  return {
    referrer: [fixed, commission].filter(Boolean).join(" ") || "Share your code with friends so they can sign up.",
    referee: gifts.length ? `People who sign up with your code get ${gifts.join(" and ")}.` : null,
  };
}
