import { z } from "zod";
import { jsonError, newReference } from "@/lib/api";
import { encrypt } from "@/lib/crypto";
import { handleAuthError, requireUser } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { accountsClient, activeProvider, withMarkupKobo } from "@/lib/providers/registry";
import { ProviderError } from "@/lib/providers/types";
import { InsufficientBalance, debitForOrder, refundOrder } from "@/lib/wallet";
import { Order } from "@/models/order";

const bodySchema = z.object({
  slug: z.string().trim().min(1).max(200),
  quantity: z.number().int().min(1).max(100),
});

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError("Pick an account and quantity");
    const { slug, quantity } = parsed.data;

    const provider = await activeProvider("accounts");
    const client = accountsClient(provider);

    // Authoritative price and stock come from the provider, not the client.
    let listing;
    try {
      listing = await client.listing(slug);
    } catch (err) {
      return jsonError(err instanceof ProviderError ? err.message : "Could not load that listing", 502);
    }
    if (listing.stock < quantity) return jsonError(`Only ${listing.stock} in stock`);
    const price = withMarkupKobo(listing.priceNgn, provider) * quantity;

    await connectDB();
    const order = await Order.create({
      userId: user._id,
      kind: "accounts",
      providerId: provider._id,
      reference: newReference("A"),
      title: `${listing.title} x${quantity}`,
      quantity,
      price,
      status: "processing",
      meta: { slug },
    });

    try {
      await debitForOrder(user._id, price, order.reference, order.title);
    } catch (err) {
      await order.deleteOne();
      if (err instanceof InsufficientBalance) return jsonError("Insufficient wallet balance", 402, "insufficient_balance");
      throw err;
    }

    try {
      // Upstream purchase is NOT retry-safe: never retry automatically.
      const result = await client.purchase({ slug, quantity });
      order.externalId = result.orderId;
      order.secretEnc = encrypt(JSON.stringify(result.accounts));
      order.status = "completed";
      await order.save();
      return Response.json({ orderId: String(order._id) });
    } catch (err) {
      const e = err instanceof ProviderError ? err : new ProviderError("Purchase failed", true);
      order.error = e.message;
      if (e.ambiguous) {
        order.status = "review"; // may or may not have been delivered: admin reconciles, no auto-refund
        await order.save();
        return jsonError("We couldn't confirm your purchase. Our team will review it shortly.", 502, "needs_review");
      }
      order.status = "failed";
      await order.save();
      await refundOrder(order._id);
      return jsonError(`${e.message}. You have been refunded.`, 502);
    }
  } catch (err) {
    if (err instanceof Response) return err;
    return handleAuthError(err);
  }
}
