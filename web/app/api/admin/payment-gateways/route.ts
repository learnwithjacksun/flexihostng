import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { getGatewayConfig } from "@/lib/payments/config";
import { gatewayIds } from "@/lib/payments";
import { PaymentGatewayConfig } from "@/models/payment-gateway";

const labels = { paystack: "Paystack", korapay: "Korapay", questpay: "Questpay" } as const;

/** Never includes the secret: only whether one is set, where it comes from, and its last 4 chars. */
export async function GET(request: Request) {
  try {
    await requireAdmin();
    await connectDB();
    const appUrl = process.env.APP_URL || new URL(request.url).origin;
    const rows = await PaymentGatewayConfig.find().lean();

    const items = await Promise.all(
      gatewayIds.map(async (id) => {
        const row = rows.find((r) => r.gateway === id);
        const cfg = await getGatewayConfig(id);
        return {
          id,
          label: labels[id],
          enabled: cfg.enabled,
          hasKey: !!cfg.secret,
          source: cfg.source,
          keyHint: cfg.source === "db" ? (row?.secretHint ?? null) : cfg.secret ? cfg.secret.slice(-4) : null,
          baseUrl: row?.baseUrl ?? cfg.baseUrl ?? null,
          webhookUrl: `${appUrl}/api/webhooks/${id}`,
        };
      }),
    );
    return Response.json({ items });
  } catch (err) {
    return handleAuthError(err);
  }
}
