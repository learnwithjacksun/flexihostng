import type { HydratedDocument, Types } from "mongoose";
import { newReference } from "@/lib/api";
import { encrypt } from "@/lib/crypto";
import { afterOrderFinal, rewardReferrer } from "@/lib/referrals";
import { connectDB } from "@/lib/mongodb";
import { NUMBER_TTL_MS } from "@/lib/numbers";
import { numberNames } from "@/lib/numbers-catalog";
import { accountsClient, activeProvider, numbersClient, requireRate, smmClient, withMarkupKobo } from "@/lib/providers/registry";
import { ProviderError } from "@/lib/providers/types";
import { smmPriceKobo, smmTypeSupported } from "@/lib/smm-pricing";
import { InsufficientBalance, debitForOrder, refundOrder } from "@/lib/wallet";
import { emitOrderEvent } from "@/lib/webhooks";
import { Order, type OrderDoc } from "@/models/order";
import { Provider } from "@/models/provider";
import { SmmService } from "@/models/smm-service";
import { OrderError } from "./errors";

export type OrderDocument = HydratedDocument<OrderDoc>;
type UserLike = { _id: Types.ObjectId };

/** Who is buying and how: the source is recorded on the order; clientRef makes the purchase idempotent. */
export type PurchaseContext = {
  source: "web" | "bot" | "whatsapp" | "api";
  clientRef?: string;
  apiKeyId?: Types.ObjectId;
};

/** `replayed` is true when an earlier order with the same clientRef was returned instead of buying again. */
export type PurchaseResult = { order: OrderDocument; replayed: boolean };

type Draft = {
  kind: "numbers" | "smm" | "accounts";
  providerId: Types.ObjectId;
  prefix: "N" | "B" | "A";
  title: string;
  quantity: number;
  price: number;
  meta: Record<string, unknown>;
};

type Messages = {
  /** Shown when the provider's answer is unknown (the charge is kept for review). */
  review: string;
  /** Shown when the provider definitely failed (the user is refunded). */
  failed: (providerMessage: string) => string;
  /** Used when something unexpected (not a provider error) is thrown. */
  fallback: string;
};

const isDuplicateKey = (err: unknown) => (err as { code?: number })?.code === 11000;

/**
 * The one order pipeline: (idempotency check) -> create -> debit -> provider call -> active/completed,
 * or review (unknown outcome, charge kept) / failed (refunded). Throws OrderError for every failure.
 */
async function placeOrder(
  user: UserLike,
  ctx: PurchaseContext,
  draft: Draft,
  run: (order: OrderDocument) => Promise<void>,
  messages: Messages,
): Promise<PurchaseResult> {
  await connectDB();

  if (ctx.clientRef) {
    const existing = await Order.findOne({ userId: user._id, clientRef: ctx.clientRef });
    if (existing) return { order: existing, replayed: true };
  }

  let order: OrderDocument;
  try {
    order = await Order.create({
      userId: user._id,
      kind: draft.kind,
      providerId: draft.providerId,
      reference: newReference(draft.prefix),
      title: draft.title,
      quantity: draft.quantity,
      price: draft.price,
      status: "processing",
      meta: draft.meta,
      source: ctx.source,
      ...(ctx.clientRef ? { clientRef: ctx.clientRef } : {}),
      ...(ctx.apiKeyId ? { apiKeyId: ctx.apiKeyId } : {}),
    });
  } catch (err) {
    // Two requests with the same Idempotency-Key at once: the second gets the first one's order.
    if (ctx.clientRef && isDuplicateKey(err)) {
      const existing = await Order.findOne({ userId: user._id, clientRef: ctx.clientRef });
      if (existing) return { order: existing, replayed: true };
    }
    throw err;
  }

  try {
    await debitForOrder(user._id, draft.price, order.reference, draft.title);
  } catch (err) {
    await order.deleteOne();
    if (err instanceof InsufficientBalance) throw new OrderError("insufficient_balance", "Insufficient wallet balance", 402);
    throw err;
  }

  try {
    await run(order);
    await order.save();
  } catch (err) {
    // Anything that isn't a definite provider rejection may have gone through upstream: review, don't refund.
    const e = err instanceof ProviderError ? err : new ProviderError(messages.fallback, true);
    order.error = e.message;
    if (e.ambiguous) {
      order.status = "review";
      await order.save();
      await emitOrderEvent(order, "order.review");
      throw new OrderError("needs_review", messages.review, 502, String(order._id));
    }
    order.status = "failed";
    await order.save();
    await refundOrder(order._id, undefined, { reason: "failed" });
    throw new OrderError("provider_error", messages.failed(e.message), 502, String(order._id));
  }

  if (order.status === "completed") {
    await emitOrderEvent(order, "order.completed");
    await afterOrderFinal(order._id); // delivered on the spot (accounts): % commission on purchases
  }
  // A successful purchase pays this user's referrer if "first purchase" is the trigger (once; never throws).
  await rewardReferrer(user._id, "first_purchase");
  return { order, replayed: false };
}

// ---- Virtual numbers ----

export async function buyNumber(
  user: UserLike,
  input: { service: string; country: string; serviceName?: string; countryName?: string },
  ctx: PurchaseContext,
): Promise<PurchaseResult> {
  const { service, country } = input;
  if (ctx.clientRef) {
    await connectDB();
    const existing = await Order.findOne({ userId: user._id, clientRef: ctx.clientRef });
    if (existing) return { order: existing, replayed: true };
  }

  const provider = await activeProvider("numbers");
  const rate = await requireRate(provider);
  const client = numbersClient(provider);

  // Price comes from the provider, never from the caller.
  let price: number;
  try {
    const quote = await client.price(service, country);
    if (!quote.cost || quote.count <= 0) {
      throw new OrderError("not_available", "No numbers are available for that selection right now", 400);
    }
    price = withMarkupKobo(quote.cost, provider, rate);
  } catch (err) {
    if (err instanceof OrderError) throw err;
    throw new OrderError("provider_error", err instanceof ProviderError ? err.message : "Could not get the price", 502);
  }

  const names =
    input.serviceName && input.countryName
      ? { serviceName: input.serviceName, countryName: input.countryName }
      : await numberNames(service, country);
  const title = `${input.serviceName || names.serviceName} number (${input.countryName || names.countryName})`;

  return placeOrder(
    user,
    ctx,
    { kind: "numbers", providerId: provider._id, prefix: "N", title, quantity: 1, price, meta: { service, country } },
    async (order) => {
      const rental = await client.rent({ service, country, orderId: order.reference });
      order.externalId = rental.externalId;
      // Counted from activation so the timer never promises more time than upstream gives.
      const expiresAt = new Date(Date.now() + NUMBER_TTL_MS).toISOString();
      order.meta = { ...(order.meta as object), phone: rental.phone, expiresAt };
      order.status = "active";
    },
    {
      review: "We couldn't confirm your number. Our team will review it shortly.",
      failed: (m) => `${m}. You have been refunded.`,
      fallback: "Could not get a number",
    },
  );
}

// ---- Social media boosting ----

/**
 * What the customer sees when the panel rejects a boost (they're refunded either way).
 * The panel's own text stays on order.error for the admin; customers never learn our panel balance.
 */
export function boostFailedMessage(panelMessage: string) {
  const m = panelMessage.toLowerCase();
  if (m.includes("active order") && m.includes("link")) {
    return "You already have an order running for this link. Try again when it's done. You have been refunded.";
  }
  if (/not.?enough.?funds|insufficient|low balance|not enough balance/.test(m)) {
    return "This service is temporarily unavailable. You have been refunded.";
  }
  if (/incorrect service|service.*(not found|disabled|unavailable)/.test(m)) {
    return "This service is no longer available. You have been refunded.";
  }
  return `Order failed: ${panelMessage}. You have been refunded.`;
}

export async function buyBoost(
  user: UserLike,
  input: { serviceId: string; link: string; quantity: number },
  ctx: PurchaseContext,
): Promise<PurchaseResult> {
  const { serviceId, link, quantity } = input;
  await connectDB();
  if (ctx.clientRef) {
    const existing = await Order.findOne({ userId: user._id, clientRef: ctx.clientRef });
    if (existing) return { order: existing, replayed: true };
  }

  const service = await SmmService.findById(serviceId).catch(() => null);
  const provider = service && (await Provider.findOne({ _id: service.providerId, active: true, kind: "smm" }));
  if (!service || !service.enabled || !provider || !smmTypeSupported(service.type)) {
    throw new OrderError("not_available", "That service is not available", 404);
  }
  if (quantity < service.min || quantity > service.max) {
    throw new OrderError(
      "invalid_request",
      `Quantity must be between ${service.min.toLocaleString()} and ${service.max.toLocaleString()}`,
      400,
    );
  }

  const rate = await requireRate(provider);
  const price = smmPriceKobo(service, provider, rate, quantity); // never trust a client price
  return placeOrder(
    user,
    ctx,
    {
      kind: "smm",
      providerId: provider._id,
      prefix: "B",
      title: service.name,
      quantity,
      price,
      // serviceId: the provider's id (used for status calls); smmServiceId: ours (returned by the API).
      meta: { link, serviceId: service.externalId, smmServiceId: String(service._id) },
    },
    async (order) => {
      const { externalId } = await smmClient(provider).placeOrder({ serviceId: service.externalId, link, quantity });
      order.externalId = externalId;
      order.status = "active";
    },
    {
      review: "We couldn't confirm your order. Our team will review it shortly.",
      failed: boostFailedMessage,
      fallback: "Order failed",
    },
  );
}

// ---- Social media accounts ----

export async function buyAccounts(
  user: UserLike,
  input: { slug: string; quantity: number },
  ctx: PurchaseContext,
): Promise<PurchaseResult> {
  const { slug, quantity } = input;
  if (ctx.clientRef) {
    await connectDB();
    const existing = await Order.findOne({ userId: user._id, clientRef: ctx.clientRef });
    if (existing) return { order: existing, replayed: true };
  }

  const provider = await activeProvider("accounts");
  const rate = await requireRate(provider);
  const client = accountsClient(provider);

  // Authoritative price and stock come from the provider, not the caller.
  let listing;
  try {
    listing = await client.listing(slug);
  } catch (err) {
    throw new OrderError("provider_error", err instanceof ProviderError ? err.message : "Could not load that listing", 502);
  }
  if (listing.stock < quantity) throw new OrderError("not_available", `Only ${listing.stock} in stock`, 400);
  const price = withMarkupKobo(listing.priceNgn, provider, rate) * quantity;

  return placeOrder(
    user,
    ctx,
    {
      kind: "accounts",
      providerId: provider._id,
      prefix: "A",
      title: `${listing.title} x${quantity}`,
      quantity,
      price,
      meta: { slug },
    },
    async (order) => {
      // Upstream purchase is NOT retry-safe: never retry automatically.
      const result = await client.purchase({ slug, quantity });
      order.externalId = result.orderId;
      order.secretEnc = encrypt(JSON.stringify(result.accounts));
      order.status = "completed";
    },
    {
      review: "We couldn't confirm your purchase. Our team will review it shortly.",
      failed: (m) => `${m}. You have been refunded.`,
      fallback: "Purchase failed",
    },
  );
}
