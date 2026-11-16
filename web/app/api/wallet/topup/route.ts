import { z } from "zod";
import { handleAuthError, requireUser } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { getGateway, listGateways } from "@/lib/payments";
import { getTopupLimits } from "@/lib/settings";
import { Transaction } from "@/models/transaction";

const bodySchema = z.object({
  amount: z.number().int().positive(), // naira, range-checked against admin settings below
  gateway: z.enum(["paystack", "korapay", "questpay"]),
});

/** Which gateways are available right now, plus the top-up limits. */
export async function GET() {
  const [gateways, limits] = await Promise.all([listGateways(), getTopupLimits()]);
  return Response.json({ gateways, min: limits.min, max: limits.max });
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();

    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    const { min, max } = await getTopupLimits();
    if (!parsed.success || parsed.data.amount < min || parsed.data.amount > max) {
      return Response.json(
        { error: `Enter an amount between ₦${min.toLocaleString()} and ₦${max.toLocaleString()}` },
        { status: 400 },
      );
    }
    if (!user.phone) {
      return Response.json(
        { error: "Add your phone number to continue", code: "phone_required" },
        { status: 400 },
      );
    }

    const gateway = await getGateway(parsed.data.gateway);
    if (!gateway) {
      return Response.json({ error: "That payment method is not available right now" }, { status: 503 });
    }

    const appUrl = process.env.APP_URL || new URL(request.url).origin;
    const amountKobo = parsed.data.amount * 100;
    const reference = `TOPUP-${user._id}-${Date.now()}`;

    await connectDB();
    await Transaction.create({
      userId: user._id,
      type: "topup",
      status: "pending",
      amount: amountKobo,
      gateway: gateway.id,
      reference,
      description: "Wallet top-up",
    });

    try {
      const { checkoutUrl } = await gateway.initialize({
        reference,
        userId: String(user._id),
        email: user.email,
        phone: user.phone,
        amountKobo,
        returnUrl: `${appUrl}/wallet`,
      });
      return Response.json({ checkoutUrl, reference });
    } catch (err) {
      console.error("[topup] initialize failed", err);
      await Transaction.updateOne({ reference }, { status: "failed" });
      return Response.json({ error: "Could not start checkout. Try again." }, { status: 502 });
    }
  } catch (err) {
    return handleAuthError(err);
  }
}
