// Copied from bot/src/api.ts. Differences: the user is a WhatsApp chat id sent as x-whatsapp-id.
import { config } from "./config.js";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
    /** The request may or may not have been carried out. Never retry a purchase on this. */
    public unknownOutcome = false,
  ) {
    super(message);
  }
}

/** Call the website. A body makes it a POST. No automatic retries, ever. */
export async function api<T>(path: string, opts: { user?: string; body?: unknown; timeoutMs?: number } = {}): Promise<T> {
  const headers: Record<string, string> = { "x-bot-key": config.botSecret };
  if (opts.user) headers["x-whatsapp-id"] = opts.user;
  if (opts.body !== undefined) headers["content-type"] = "application/json";

  let res: Response;
  try {
    res = await fetch(config.webUrl + path, {
      method: opts.body === undefined ? "GET" : "POST",
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      redirect: "error", // never forward the bot key to another address
      signal: AbortSignal.timeout(opts.timeoutMs ?? 45_000),
    });
  } catch {
    throw new ApiError("The service is not reachable right now. Try again shortly.", 0, undefined, true);
  }

  const json = (await res.json().catch(() => null)) as (T & { error?: string; code?: string }) | null;
  if (!res.ok || json === null) {
    throw new ApiError(
      json?.error ?? "Something went wrong. Try again shortly.",
      res.status,
      json?.code,
      json === null || res.status === 500,
    );
  }
  return json;
}

const cache = new Map<string, { at: number; data: unknown }>();

/** For public catalogs only. */
export async function cached<T>(path: string, ttlMs: number): Promise<T> {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < ttlMs) return hit.data as T;
  const data = await api<T>(path);
  if (cache.size > 200) cache.clear();
  cache.set(path, { at: Date.now(), data });
  return data;
}

/** GET /api/support: support channels set by the admin, in display order. */
export type Support = {
  channels: { id: string; type: string; label: string; value: string; note: string; href: string }[];
  bots: { telegram: string | null; whatsapp: string | null };
};

/** A bonus from an influencer's code, usable once the target has been spent or deposited (kobo). */
export type LockedBonus = { kobo: number; targetKobo: number; progressKobo?: number; basis: string };

export type Me = { user: { email: string; phone: string | null; balance: number; lockedBonus?: LockedBonus | null } | null };

/** "🔒 Locked bonus ₦1,000: ₦3,500 of ₦10,000 spent". */
export const lockedBonusLine = (b: LockedBonus, naira: (kobo: number) => string) =>
  `🔒 Locked bonus ${naira(b.kobo)}: ${naira(b.progressKobo ?? 0)} of ${naira(b.targetKobo)} ${b.basis === "spend" ? "spent" : "deposited"}`;

export type Order = {
  id: string;
  kind: "smm" | "numbers" | "accounts";
  reference: string;
  title: string;
  quantity: number;
  price: number;
  status: string;
  refunded: boolean;
  phone: string | null;
  code: string | null;
  link: string | null;
  providerStatus: string | null;
  accounts?: string[];
  createdAt: string;
  /** Number orders only: when the rental stops accepting codes (ISO). */
  expiresAt: string | null;
};
