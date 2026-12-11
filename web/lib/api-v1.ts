import { createHash, randomBytes } from "node:crypto";
import type { HydratedDocument } from "mongoose";
import { z } from "zod";
import { connectDB } from "@/lib/mongodb";
import { OrderError } from "@/lib/orders/errors";
import { ProviderError } from "@/lib/providers/types";
import { getApiSettings } from "@/lib/settings";
import { ApiKey, type ApiKeyDoc } from "@/models/api-key";
import { RateLimit } from "@/models/rate-limit";
import { User, type UserDoc } from "@/models/user";

// ---- Keys ----

export const KEY_PREFIX = "fh_live_";
export const MAX_ACTIVE_KEYS = 5;

export const hashApiKey = (key: string) => createHash("sha256").update(key).digest("hex");

/** A new random key. Only the hash is stored; `key` is shown to the user once. */
export function generateApiKey() {
  const key = `${KEY_PREFIX}${randomBytes(32).toString("base64url")}`;
  return { key, hash: hashApiKey(key), prefix: key.slice(0, KEY_PREFIX.length + 4), hint: key.slice(-4) };
}

// ---- Errors ----

export type ApiErrorCode =
  | "unauthorized"
  | "api_disabled"
  | "rate_limited"
  | "invalid_request"
  | "not_found"
  | "method_not_allowed"
  | "internal_error";

export class ApiError extends Error {
  constructor(
    public code: ApiErrorCode | OrderError["code"],
    message: string,
    public status: number,
    public headers: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** `{ "error": { "code", "message", "order_id"? } }`, the one error shape of the public API. */
export function errorResponse(err: unknown) {
  if (err instanceof ApiError) {
    return Response.json({ error: { code: err.code, message: err.message } }, { status: err.status, headers: err.headers });
  }
  if (err instanceof OrderError) {
    return Response.json(
      { error: { code: err.code, message: err.message, ...(err.orderId ? { order_id: err.orderId } : {}) } },
      { status: err.status },
    );
  }
  if (err instanceof ProviderError) {
    return Response.json({ error: { code: "provider_error", message: err.message } }, { status: 502 });
  }
  console.error("[api/v1]", err);
  return Response.json({ error: { code: "internal_error", message: "Something went wrong on our side. Please try again." } }, { status: 500 });
}

// ---- Auth + rate limiting ----

export type ApiAuth = {
  user: HydratedDocument<UserDoc>;
  apiKey: HydratedDocument<ApiKeyDoc>;
  rate: { limit: number; remaining: number; reset: number };
};

const unauthorized = (message: string) =>
  new ApiError("unauthorized", message, 401, { "WWW-Authenticate": 'Bearer realm="FlexiHost API"' });

async function consumeRateLimit(keyId: string, limit: number) {
  const windowMs = 60_000;
  const windowStart = Math.floor(Date.now() / windowMs) * windowMs;
  const key = `api:${keyId}:${windowStart}`;
  const bump = () =>
    RateLimit.findOneAndUpdate(
      { key },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(windowStart + 2 * windowMs) } },
      { upsert: true, new: true },
    );
  // Two first requests in the same window can race on the upsert: retry once.
  const doc = await bump().catch((err) => ((err as { code?: number })?.code === 11000 ? bump() : Promise.reject(err)));
  const reset = Math.ceil((windowStart + windowMs) / 1000);
  return { limit, remaining: Math.max(0, limit - (doc?.count ?? limit)), reset, exceeded: (doc?.count ?? 0) > limit };
}

/** Authenticate `Authorization: Bearer fh_live_…`, check access switches, then count the request. */
export async function authenticate(request: Request): Promise<ApiAuth> {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  if (!match) throw unauthorized("Send your API key as: Authorization: Bearer fh_live_…");
  const token = match[1];
  if (!token.startsWith(KEY_PREFIX) || token.length < KEY_PREFIX.length + 20) throw unauthorized("That API key is not valid");

  await connectDB();
  const apiKey = await ApiKey.findOne({ hash: hashApiKey(token), revokedAt: null });
  if (!apiKey) throw unauthorized("That API key is not valid or has been revoked");
  const user = await User.findById(apiKey.userId);
  if (!user || user.suspended) throw unauthorized("That API key is not valid or has been revoked");

  const settings = await getApiSettings();
  if (!settings.enabled) throw new ApiError("api_disabled", "The FlexiHost API is temporarily unavailable", 503);
  if (user.apiEnabled === false) throw new ApiError("api_disabled", "API access is turned off for this account. Contact support.", 403);

  const rate = await consumeRateLimit(String(apiKey._id), settings.rateLimitPerMin);
  if (rate.exceeded) {
    throw new ApiError("rate_limited", `Too many requests: the limit is ${rate.limit} per minute per key`, 429, {
      "Retry-After": String(Math.max(1, rate.reset - Math.floor(Date.now() / 1000))),
      ...rateHeaders(rate),
    });
  }

  // Remember when the key was last used, at most once a minute, without slowing the request.
  if (!apiKey.lastUsedAt || Date.now() - apiKey.lastUsedAt.getTime() > 60_000) {
    ApiKey.updateOne({ _id: apiKey._id }, { $set: { lastUsedAt: new Date() } }).catch(() => {});
  }
  return { user, apiKey, rate };
}

const rateHeaders = (r: { limit: number; remaining: number; reset: number }) => ({
  "X-RateLimit-Limit": String(r.limit),
  "X-RateLimit-Remaining": String(r.remaining),
  "X-RateLimit-Reset": String(r.reset),
});

type Handler<P> = (request: Request, auth: ApiAuth, params: P) => Promise<Response>;

/** Wrap a v1 handler: authentication, rate-limit headers, and the uniform error shape. */
export function apiRoute<P extends Record<string, string> = Record<string, never>>(handler: Handler<P>) {
  return async (request: Request, ctx: { params: Promise<P> }) => {
    let rate: ApiAuth["rate"] | undefined;
    let res: Response;
    try {
      const auth = await authenticate(request);
      rate = auth.rate;
      res = await handler(request, auth, ((await ctx?.params) ?? {}) as P);
    } catch (err) {
      res = errorResponse(err);
    }
    if (rate) for (const [k, v] of Object.entries(rateHeaders(rate))) res.headers.set(k, v);
    res.headers.set("Cache-Control", "no-store");
    return res;
  };
}

// ---- Request helpers ----

/** Parse and validate a JSON body; zod issues become a readable invalid_request message. */
export async function readBody<T extends z.ZodTypeAny>(request: Request, schema: T): Promise<z.infer<T>> {
  const raw = await request.json().catch(() => undefined);
  if (raw === undefined) throw new ApiError("invalid_request", "The request body must be valid JSON", 400);
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue?.path.length ? `${issue.path.join(".")}: ` : "";
    throw new ApiError("invalid_request", `${where}${issue?.message ?? "Invalid request"}`, 400);
  }
  return parsed.data;
}

/** `Idempotency-Key` header (1–64 chars), used as the order's clientRef. */
export function idempotencyKey(request: Request) {
  const v = request.headers.get("idempotency-key")?.trim();
  if (!v) return undefined;
  if (v.length > 64 || !/^[\x21-\x7e]+$/.test(v)) {
    throw new ApiError("invalid_request", "Idempotency-Key must be 1–64 visible ASCII characters", 400);
  }
  return v;
}

export const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(data, { status, headers });

export function intParam(sp: URLSearchParams, name: string, fallback: number, min: number, max: number) {
  const raw = sp.get(name);
  if (raw === null || raw === "") return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new ApiError("invalid_request", `${name} must be a whole number between ${min} and ${max}`, 400);
  }
  return n;
}
