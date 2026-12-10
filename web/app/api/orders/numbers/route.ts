import { z } from "zod";
import { jsonError, newReference } from "@/lib/api";
import { handleAuthError, requireUser } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { NUMBER_TTL_MS } from "@/lib/numbers";
import { activeProvider, numbersClient, withMarkupKobo } from "@/lib/providers/registry";
import { ProviderError } from "@/lib/providers/types";
import { InsufficientBalance, debitForOrder, refundOrder } from "@/lib/wallet";
import { Order } from "@/models/order";

const bodySchema = z.object({
  service: z.string().trim().min(1).max(50),
  country: z.string().trim().min(1).max(50),
  serviceName: z.string().trim().max(100).optional(),
  countryName: z.string().trim().max(100).optional(),
});

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError("Pick a service and country");
    const { service, country, serviceName, countryName } = parsed.data;

    const provider = await activeProvider("numbers");
    const client = numbersClient(provider);

    // Price comes from the provider, never from the client.
    let price: number;
    try {
      const quote = await client.price(service, country);
      if (!quote.cost || quote.count <= 0) return jsonError("No numbers are available for that selection right now");
      price = withMarkupKobo(quote.cost, provider);
    } catch (err) {
      return jsonError(err instanceof ProviderError ? err.message : "Could not get the price", 502);
    }

    await connectDB();
    const title = `${serviceName || service} number (${countryName || country})`;
    const order = await Order.create({
      userId: user._id,
      kind: "numbers",
      providerId: provider._id,
      reference: newReference("N"),
      title,
      price,
      status: "processing",
      meta: { service, country },
    });

    try {
      await debitForOrder(user._id, price, order.reference, title);
    } catch (err) {
      await order.deleteOne();
      if (err instanceof InsufficientBalance) return jsonError("Insufficient wallet balance", 402, "insufficient_balance");
      throw err;
    }

    try {
      const rental = await client.rent({ service, country, orderId: order.reference });
      order.externalId = rental.externalId;
      // Counted from activation so the timer never promises more time than upstream gives.
      const expiresAt = new Date(Date.now() + NUMBER_TTL_MS).toISOString();
      order.meta = { ...(order.meta as object), phone: rental.phone, expiresAt };
      order.status = "active";
      await order.save();
      return Response.json({ orderId: String(order._id) });
    } catch (err) {
      const e = err instanceof ProviderError ? err : new ProviderError("Could not get a number");
      order.error = e.message;
      if (e.ambiguous) {
        // Provider unreachable: a number may have been rented. Keep the charge for review.
        order.status = "review";
        await order.save();
        return jsonError("We couldn't confirm your number. Our team will review it shortly.", 502, "needs_review");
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
