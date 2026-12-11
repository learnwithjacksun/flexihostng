import { randomBytes } from "node:crypto";
import type { HydratedDocument, Types } from "mongoose";
import { after } from "next/server";
import { decrypt, encrypt } from "@/lib/crypto";
import { connectDB } from "@/lib/mongodb";
import { hmacHex } from "@/lib/payments/util";
import { toPublicOrder } from "@/lib/public-order";
import { hintOf } from "@/lib/secret";
import { UnsafeUrlError, assertPublicUrl } from "@/lib/url-guard";
import { WebhookDelivery, type WebhookDeliveryDoc } from "@/models/webhook-delivery";
import { WebhookEndpoint } from "@/models/webhook-endpoint";

/** Events a user can subscribe to. `webhook.test` is always sent on request. */
export const ORDER_EVENTS = ["order.completed", "order.refunded", "order.partial", "order.review"] as const;
export type OrderEvent = (typeof ORDER_EVENTS)[number];
export type RefundReason = "expired" | "cancelled" | "provider_cancelled" | "failed" | "admin";

/** Wait before attempt 2, 3, … 7. After the last one the delivery is marked failed. */
export const RETRY_DELAYS_MS = [60_000, 5 * 60_000, 30 * 60_000, 2 * 3_600_000, 6 * 3_600_000, 12 * 3_600_000];
export const MAX_ATTEMPTS = RETRY_DELAYS_MS.length + 1;
/** Consecutive failed attempts after which an endpoint is switched off. */
export const AUTO_DISABLE_AFTER = 50;
const RETENTION_MS = 30 * 24 * 3_600_000;
const TIMEOUT_MS = 10_000;
const LEASE_MS = 60_000;

export const newEventId = () => `evt_${randomBytes(12).toString("hex")}`;
export const newWebhookSecret = () => `whsec_${randomBytes(24).toString("base64url")}`;

/** `FlexiHost-Signature` value: v1=<hex HMAC-SHA256(secret, "<timestamp>.<raw body>")>. */
export const signPayload = (secret: string, timestamp: number, body: string) =>
  `v1=${hmacHex("sha256", secret, `${timestamp}.${body}`)}`;

type OrderLike = Parameters<typeof toPublicOrder>[0] & { userId: Types.ObjectId; _id: unknown };
type DeliveryDocument = HydratedDocument<WebhookDeliveryDoc>;

/** Send queued events right after the current response; the background scheduler catches anything left. */
export function scheduleDispatch() {
  try {
    after(() => dispatchDue(10).catch((err) => console.error("[webhooks] dispatch", err)));
  } catch {
    // Not inside a request (e.g. a script): the scheduler will deliver it.
  }
}

/**
 * Queue an order event for the order's owner, if they have an enabled webhook subscribed to it.
 * Never throws: webhooks must not break orders.
 */
export async function emitOrderEvent(order: OrderLike, type: OrderEvent, extra: Record<string, unknown> = {}) {
  try {
    await connectDB();
    const endpoint = await WebhookEndpoint.findOne({ userId: order.userId, enabled: true }).select("events").lean();
    if (!endpoint || !endpoint.events.includes(type)) return;
    const eventId = newEventId();
    await WebhookDelivery.create({
      eventId,
      userId: order.userId,
      type,
      orderId: order._id as Types.ObjectId,
      payload: { id: eventId, type, created: new Date().toISOString(), data: { order: toPublicOrder(order), ...extra } },
      expiresAt: new Date(Date.now() + RETENTION_MS),
    });
    scheduleDispatch();
  } catch (err) {
    console.error("[webhooks] could not queue", type, err);
  }
}

/** Claim and send up to `limit` due deliveries. Safe to run concurrently (each row is leased). */
export async function dispatchDue(limit = 25) {
  await connectDB();
  let delivered = 0;
  let failed = 0;
  for (let i = 0; i < limit; i++) {
    const now = new Date();
    const d = await WebhookDelivery.findOneAndUpdate(
      { status: "pending", nextAttemptAt: { $lte: now }, $or: [{ lockedUntil: null }, { lockedUntil: { $lte: now } }] },
      { $set: { lockedUntil: new Date(now.getTime() + LEASE_MS) } },
      { sort: { nextAttemptAt: 1 }, new: true },
    );
    if (!d) break;
    if (await attemptDelivery(d)) delivered++;
    else failed++;
  }
  return { delivered, failed };
}

/** One HTTP attempt for a claimed delivery; records the outcome and schedules a retry if needed. */
async function attemptDelivery(d: DeliveryDocument): Promise<boolean> {
  const isTest = d.type === "webhook.test";
  const endpoint = await WebhookEndpoint.findOne({ userId: d.userId });
  if (!endpoint || (!endpoint.enabled && !isTest)) {
    d.status = "failed";
    d.lastError = endpoint ? "The webhook is switched off" : "The webhook was removed";
    d.lockedUntil = undefined;
    await d.save();
    return false;
  }

  const body = JSON.stringify(d.payload);
  const timestamp = Math.floor(Date.now() / 1000);
  let statusCode: number | undefined;
  let error: string | undefined;
  try {
    await assertPublicUrl(endpoint.url);
    const res = await fetch(endpoint.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "FlexiHost-Webhooks/1.0",
        "FlexiHost-Event": d.type,
        "FlexiHost-Delivery": d.eventId,
        "FlexiHost-Timestamp": String(timestamp),
        "FlexiHost-Signature": signPayload(decrypt(endpoint.secretEnc), timestamp, body),
      },
      body,
      redirect: "manual", // never follow redirects to somewhere we didn't check
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    statusCode = res.status;
    await res.body?.cancel().catch(() => {});
    if (res.status < 200 || res.status >= 300) error = `Your endpoint answered HTTP ${res.status}`;
  } catch (err) {
    error =
      err instanceof UnsafeUrlError
        ? err.message
        : (err as Error)?.name === "TimeoutError"
          ? `No response within ${TIMEOUT_MS / 1000} seconds`
          : "Could not connect to your endpoint";
  }

  d.attempts += 1;
  d.lastStatusCode = statusCode;
  d.lockedUntil = undefined;

  if (!error) {
    d.status = "delivered";
    d.deliveredAt = new Date();
    d.lastError = undefined;
    await d.save();
    await WebhookEndpoint.updateOne({ _id: endpoint._id }, { $set: { consecutiveFailures: 0, lastSuccessAt: new Date() } });
    return true;
  }

  d.lastError = error;
  if (isTest || d.attempts >= MAX_ATTEMPTS) d.status = "failed"; // test events are sent once
  else d.nextAttemptAt = new Date(Date.now() + RETRY_DELAYS_MS[d.attempts - 1]);
  await d.save();

  if (!isTest) {
    const ep = await WebhookEndpoint.findOneAndUpdate(
      { _id: endpoint._id },
      { $inc: { consecutiveFailures: 1 }, $set: { lastFailureAt: new Date() } },
      { new: true },
    );
    if (ep?.enabled && ep.consecutiveFailures >= AUTO_DISABLE_AFTER) {
      ep.enabled = false;
      ep.disabledReason = `Switched off automatically after ${AUTO_DISABLE_AFTER} failed deliveries in a row. Fix your endpoint, then switch it back on.`;
      await ep.save();
    }
  }
  return false;
}

// ---- Dashboard helpers ----

export type WebhookSettingsInput = { url: string; events: OrderEvent[]; enabled: boolean };

export function endpointView(ep: {
  url: string;
  events: string[];
  enabled: boolean;
  secretHint: string;
  disabledReason?: string | null;
  consecutiveFailures?: number | null;
  lastSuccessAt?: Date | null;
  lastFailureAt?: Date | null;
} | null) {
  if (!ep) return null;
  return {
    url: ep.url,
    events: ep.events,
    enabled: ep.enabled,
    secretHint: ep.secretHint,
    disabledReason: ep.disabledReason ?? null,
    consecutiveFailures: ep.consecutiveFailures ?? 0,
    lastSuccessAt: ep.lastSuccessAt ?? null,
    lastFailureAt: ep.lastFailureAt ?? null,
  };
}

/** Create or update the user's endpoint. Validates the URL; a new endpoint gets a fresh signing secret. */
export async function saveEndpoint(userId: Types.ObjectId, input: WebhookSettingsInput) {
  await assertPublicUrl(input.url);
  await connectDB();
  const existing = await WebhookEndpoint.findOne({ userId });
  if (existing) {
    existing.url = input.url;
    existing.events = input.events;
    if (input.enabled && !existing.enabled) {
      existing.consecutiveFailures = 0;
      existing.disabledReason = undefined;
    }
    existing.enabled = input.enabled;
    await existing.save();
    return { endpoint: existing, secret: null as string | null };
  }
  const secret = newWebhookSecret();
  const endpoint = await WebhookEndpoint.create({
    userId,
    url: input.url,
    events: input.events,
    enabled: input.enabled,
    secretEnc: encrypt(secret),
    secretHint: hintOf(secret),
  });
  return { endpoint, secret };
}

export async function rotateSecret(userId: Types.ObjectId) {
  await connectDB();
  const secret = newWebhookSecret();
  const ep = await WebhookEndpoint.findOneAndUpdate(
    { userId },
    { $set: { secretEnc: encrypt(secret), secretHint: hintOf(secret) } },
    { new: true },
  );
  return ep ? secret : null;
}

export async function revealSecret(userId: Types.ObjectId) {
  await connectDB();
  const ep = await WebhookEndpoint.findOne({ userId }).select("secretEnc").lean();
  return ep ? decrypt(ep.secretEnc) : null;
}

/** Send a `webhook.test` event now and report what the endpoint answered. */
export async function sendTestEvent(userId: Types.ObjectId) {
  await connectDB();
  if (!(await WebhookEndpoint.exists({ userId }))) return null;
  const eventId = newEventId();
  const d = await WebhookDelivery.create({
    eventId,
    userId,
    type: "webhook.test",
    payload: {
      id: eventId,
      type: "webhook.test",
      created: new Date().toISOString(),
      data: { message: "This is a test event from FlexiHost. Your webhook is working." },
    },
    lockedUntil: new Date(Date.now() + LEASE_MS),
    expiresAt: new Date(Date.now() + RETENTION_MS),
  });
  const ok = await attemptDelivery(d);
  return { ok, eventId, statusCode: d.lastStatusCode ?? null, error: d.lastError ?? null };
}

/** Resend a past delivery now (resets its retry schedule). */
export async function resendDelivery(userId: Types.ObjectId, deliveryId: string) {
  await connectDB();
  const d = await WebhookDelivery.findOneAndUpdate(
    { _id: deliveryId, userId, $or: [{ lockedUntil: null }, { lockedUntil: { $lte: new Date() } }] },
    { $set: { status: "pending", attempts: 0, nextAttemptAt: new Date(), lockedUntil: new Date(Date.now() + LEASE_MS) }, $unset: { lastError: 1 } },
    { new: true },
  ).catch(() => null);
  if (!d) return null;
  const ok = await attemptDelivery(d);
  return { ok, statusCode: d.lastStatusCode ?? null, error: d.lastError ?? null };
}

export function deliveryView(d: WebhookDeliveryDoc & { _id: unknown; createdAt?: Date }) {
  return {
    id: String(d._id),
    eventId: d.eventId,
    type: d.type,
    status: d.status,
    attempts: d.attempts,
    lastStatusCode: d.lastStatusCode ?? null,
    lastError: d.lastError ?? null,
    nextAttemptAt: d.status === "pending" ? d.nextAttemptAt : null,
    deliveredAt: d.deliveredAt ?? null,
    createdAt: d.createdAt ?? null,
    payload: d.payload,
  };
}
