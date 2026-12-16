import { connectDB } from "@/lib/mongodb";
import { Setting } from "@/models/setting";
import { CURRENCY_RE } from "./currency";

export { CURRENCY_CHOICES, CURRENCY_RE, effectiveCurrency } from "./currency";

/**
 * Exchange rates for providers that price in another currency (e.g. SMM panels in USD).
 * Every rate is "NGN per 1 unit". Prices must never be computed with a guessed rate:
 * when no rate is usable, ngnPerUnit returns null and callers treat the provider as unavailable.
 */

export type FxMode = "manual" | "live";
export type FxSetting = { mode: FxMode; rate?: number };
export type FxSettings = Record<string, FxSetting>;

/** USD defaults to a manual ₦1,500. A currency with no setting uses the live rate. */
export const DEFAULT_FX: FxSettings = { USD: { mode: "manual", rate: 1500 } };

function clean(value: unknown): FxSettings {
  const out: FxSettings = {};
  if (!value || typeof value !== "object") return out;
  for (const [cur, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!CURRENCY_RE.test(cur) || cur === "NGN" || !raw || typeof raw !== "object") continue;
    const r = raw as { mode?: unknown; rate?: unknown };
    const rate = Number(r.rate);
    out[cur] = {
      mode: r.mode === "live" ? "live" : "manual",
      ...(Number.isFinite(rate) && rate > 0 ? { rate } : {}),
    };
  }
  return out;
}

// ---- Admin settings (cached briefly: read on every price) ----

let settingsCache: { at: number; value: FxSettings } | null = null;

export async function getFxSettings(): Promise<FxSettings> {
  if (settingsCache && Date.now() - settingsCache.at < 30_000) return settingsCache.value;
  await connectDB();
  const row = await Setting.findOne({ key: "fxRates" }).lean();
  const value = { ...DEFAULT_FX, ...clean(row?.value) };
  settingsCache = { at: Date.now(), value };
  return value;
}

export async function setFxSettings(value: FxSettings) {
  await connectDB();
  await Setting.updateOne({ key: "fxRates" }, { $set: { value: clean(value) } }, { upsert: true });
  settingsCache = null;
}

// ---- Live rates (free, no key; updated daily upstream) ----

const LIVE_URL = "https://open.er-api.com/v6/latest/NGN";
const HOUR = 60 * 60_000;

export type LiveRates = { ngnPer: Record<string, number>; updatedAt: string | null; fetchedAt: number };

let live: LiveRates | null = null;
let lastFailure = 0;
let inFlight: Promise<LiveRates | null> | null = null;

async function fetchLive(): Promise<LiveRates | null> {
  try {
    const res = await fetch(LIVE_URL, { signal: AbortSignal.timeout(10_000), cache: "no-store" });
    const json = (await res.json().catch(() => null)) as { result?: string; rates?: Record<string, number>; time_last_update_utc?: string } | null;
    if (!res.ok || json?.result !== "success" || !json.rates) throw new Error("bad response");
    // The API gives units of each currency per 1 NGN; we need NGN per 1 unit.
    const ngnPer: Record<string, number> = {};
    for (const [cur, perNgn] of Object.entries(json.rates)) {
      if (CURRENCY_RE.test(cur) && Number.isFinite(perNgn) && perNgn > 0) ngnPer[cur] = 1 / perNgn;
    }
    live = { ngnPer, updatedAt: json.time_last_update_utc ?? null, fetchedAt: Date.now() };
    return live;
  } catch {
    lastFailure = Date.now();
    return null;
  }
}

/** Live rates, refreshed hourly. If the API is down, the last good rates are kept for up to 24 hours. */
export async function liveRates(): Promise<LiveRates | null> {
  const now = Date.now();
  if (live && now - live.fetchedAt < HOUR) return live;
  // After a failure, wait 5 minutes before trying again.
  if (now - lastFailure > 5 * 60_000) {
    inFlight ??= fetchLive().finally(() => {
      inFlight = null;
    });
    const fresh = await inFlight;
    if (fresh) return fresh;
  }
  return live && now - live.fetchedAt < 24 * HOUR ? live : null;
}

/** NGN per 1 unit of `currency`, or null when no usable rate exists (never guess a price). */
export async function ngnPerUnit(currency: string): Promise<number | null> {
  const cur = currency.toUpperCase();
  if (cur === "NGN") return 1;
  const setting = (await getFxSettings())[cur];
  // Manual rates never need the network.
  if (setting?.mode === "manual") return pickRate(setting, undefined);
  return pickRate(setting, (await liveRates())?.ngnPer[cur]);
}

/**
 * The rule, without I/O: manual mode uses the admin's rate; live mode (and a currency with no
 * setting) uses the live rate, falling back to the admin's rate. Null means "don't sell".
 */
export function pickRate(setting: FxSetting | undefined, liveRate: number | undefined): number | null {
  const manual = setting?.rate && setting.rate > 0 ? setting.rate : null;
  if (setting?.mode === "manual") return manual;
  return liveRate && Number.isFinite(liveRate) && liveRate > 0 ? liveRate : manual;
}

/** How a currency's rate is resolved right now, for the admin screens. */
export async function describeRate(currency: string) {
  const cur = currency.toUpperCase();
  const setting = cur === "NGN" ? undefined : (await getFxSettings())[cur];
  const rates = cur === "NGN" ? null : await liveRates();
  return {
    currency: cur,
    mode: cur === "NGN" ? ("manual" as const) : (setting?.mode ?? ("live" as const)),
    manualRate: setting?.rate ?? null,
    liveRate: rates?.ngnPer[cur] ?? null,
    liveUpdatedAt: rates?.updatedAt ?? null,
    rate: await ngnPerUnit(cur),
  };
}
