import { z } from "zod";
import { jsonError, newReference } from "@/lib/api";
import { handleAuthError, requireUser } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { smmClient } from "@/lib/providers/registry";
import { ProviderError } from "@/lib/providers/types";
import { smmPriceKobo } from "@/lib/smm-pricing";
import { InsufficientBalance, debitForOrder, refundOrder } from "@/lib/wallet";
import { Order } from "@/models/order";
import { Provider } from "@/models/provider";
import { SmmService } from "@/models/smm-service";

const bodySchema = z.object({
  serviceId: z.string().min(1),
  link: z.string().trim().min(3).max(500),
  quantity: z.number().int().min(1).max(100_000_000),
});

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError("Check the link and quantity and try again");
    const { serviceId, link, quantity } = parsed.data;

    await connectDB();
    const service = await SmmService.findById(serviceId).catch(() => null);
    const provider = service && (await Provider.findOne({ _id: service.providerId, active: true, kind: "smm" }));
    if (!service || !service.enabled || !provider) return jsonError("That service is not available", 404);
    if (quantity < service.min || quantity > service.max) {
      return jsonError(`Quantity must be between ${service.min.toLocaleString()} and ${service.max.toLocaleString()}`);
    }

    const price = smmPriceKobo(service, provider, quantity); // never trust a client price
    const order = await Order.create({
      userId: user._id,
      kind: "smm",
      providerId: provider._id,
      reference: newReference("B"),
      title: service.name,
      quantity,
      price,
      status: "processing",
      meta: { link, serviceId: service.externalId },
    });

    try {
      await debitForOrder(user._id, price, order.reference, service.name);
    } catch (err) {
      await order.deleteOne();
      if (err instanceof InsufficientBalance) return jsonError("Insufficient wallet balance", 402, "insufficient_balance");
      throw err;
    }

    try {
      const { externalId } = await smmClient(provider).placeOrder({
        serviceId: service.externalId,
        link,
        quantity,
      });
      order.externalId = externalId;
      order.status = "active";
      await order.save();
      return Response.json({ orderId: String(order._id) });
    } catch (err) {
      const e = err instanceof ProviderError ? err : new ProviderError("Order failed", true);
      order.error = e.message;
      if (e.ambiguous) {
        order.status = "review"; // unknown outcome: keep the charge, an admin will reconcile
        await order.save();
        return jsonError("We couldn't confirm your order. Our team will review it shortly.", 502, "needs_review");
      }
      order.status = "failed";
      await order.save();
      await refundOrder(order._id);
      return jsonError(`Order failed: ${e.message}. You have been refunded.`, 502);
    }
  } catch (err) {
    return handleAuthError(err);
  }
}
