import mongoose, { type HydratedDocument } from "mongoose";
import type { OrderDoc } from "@/models/order";
import { connectDB } from "@/lib/mongodb";
import { rewardReferrer } from "@/lib/referrals";
import { type RefundReason, emitOrderEvent } from "@/lib/webhooks";
import { Transaction } from "@/models/transaction";
import { User } from "@/models/user";

export type CreditResult = "credited" | "duplicate" | "unknown" | "amount_mismatch";

/**
 * Idempotently credit a pending top-up. Safe to call from webhooks, the return-page
 * verify and retries: the pending -> success flip and the balance increment happen in
 * one DB transaction, so a reference can only ever credit once.
 */
export async function creditTopup(
  reference: string,
  opts: { paidKobo?: number; userId?: string } = {},
): Promise<CreditResult> {
  await connectDB();

  const tx = await Transaction.findOne({ reference, type: "topup" });
  if (!tx) {
    console.warn(`[wallet] top-up credit for unknown reference ${reference}`);
    return "unknown";
  }
  if (tx.status === "success") return "duplicate";

  if (opts.userId && opts.userId !== String(tx.userId)) {
    console.error(`[wallet] user mismatch on ${reference}`);
    return "amount_mismatch";
  }
  if (opts.paidKobo !== undefined && opts.paidKobo < tx.amount) {
    console.error(`[wallet] underpayment on ${reference}: paid ${opts.paidKobo}, expected ${tx.amount}`);
    return "amount_mismatch";
  }

  const session = await mongoose.startSession();
  try {
    let result: CreditResult = "duplicate";
    let credited: { userId: mongoose.Types.ObjectId; amount: number } | null = null;
    await session.withTransaction(async () => {
      const flipped = await Transaction.findOneAndUpdate(
        { reference, type: "topup", status: { $ne: "success" } },
        { status: "success" },
        { session },
      );
      if (!flipped) {
        result = "duplicate";
        return;
      }
      await User.updateOne({ _id: flipped.userId }, { $inc: { balance: flipped.amount } }, { session });
      result = "credited";
      credited = { userId: flipped.userId, amount: flipped.amount };
    });
    // After the top-up is safely credited: pay this user's referrer if top-ups are the trigger (never throws).
    const c = credited as { userId: mongoose.Types.ObjectId; amount: number } | null; // set inside the callback
    if (c) await rewardReferrer(c.userId, "topup", { topupKobo: c.amount });
    return result;
  } finally {
    await session.endSession();
  }
}

export async function failTopup(reference: string) {
  await connectDB();
  await Transaction.updateOne({ reference, type: "topup", status: "pending" }, { status: "failed" });
}

export class InsufficientBalance extends Error {
  constructor() {
    super("Insufficient wallet balance");
  }
}

/** Atomically debit the wallet for an order; throws InsufficientBalance. */
export async function debitForOrder(userId: mongoose.Types.ObjectId | string, kobo: number, reference: string, description: string) {
  await connectDB();
  const user = await User.findOneAndUpdate(
    { _id: userId, balance: { $gte: kobo } },
    { $inc: { balance: -kobo } },
    { new: true },
  );
  if (!user) throw new InsufficientBalance();
  await Transaction.create({
    userId,
    type: "purchase",
    status: "success",
    amount: kobo,
    reference: `PUR-${reference}`,
    description,
  });
}

/**
 * Refund an order once (idempotent via order.refunded). Pass partialKobo to refund
 * only part of it (the order stays completed). Emits order.refunded / order.partial webhooks.
 */
export async function refundOrder(
  orderId: mongoose.Types.ObjectId | string,
  partialKobo?: number,
  opts: { reason?: RefundReason } = {},
): Promise<boolean> {
  await connectDB();
  const { Order } = await import("@/models/order");
  const session = await mongoose.startSession();
  try {
    // Assigned inside the transaction callback; the assertions stop TS narrowing them to their initial values.
    let done = false as boolean;
    let refunded = null as HydratedDocument<OrderDoc> | null;
    let refundedKobo = 0;
    await session.withTransaction(async () => {
      // Reset on every attempt: withTransaction may re-run this callback.
      done = false;
      refunded = null;
      const order = await Order.findOneAndUpdate(
        { _id: orderId, refunded: false },
        { refunded: true, ...(partialKobo === undefined ? { status: "refunded" } : {}) },
        { session, new: true },
      );
      if (!order) return;
      const amount = Math.min(partialKobo ?? order.price, order.price);
      refunded = order;
      refundedKobo = amount;
      if (amount > 0) {
        await User.updateOne({ _id: order.userId }, { $inc: { balance: amount } }, { session });
        await Transaction.create(
          [
            {
              userId: order.userId,
              type: "refund",
              status: "success",
              amount,
              reference: `REF-${order.reference}`,
              description: `Refund: ${order.title}`,
            },
          ],
          { session },
        );
      }
      done = true;
    });
    // Only after the transaction committed: tell the user's webhook (never throws).
    if (done && refunded) {
      await emitOrderEvent(refunded, partialKobo === undefined ? "order.refunded" : "order.partial", {
        refund_kobo: refundedKobo,
        ...(opts.reason ? { reason: opts.reason } : {}),
      });
    }
    return done;
  } finally {
    await session.endSession();
  }
}
