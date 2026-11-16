import { gatewayFetch, hmacHex, safeCompare } from "./util";
import type { GatewayCredentials, PaymentGateway } from "./types";

const BASE = "https://api.korapay.com/merchant/api/v1";
export function korapay({ secret: key }: GatewayCredentials): PaymentGateway {
  const secret = () => key;
  const auth = () => ({ Authorization: `Bearer ${key}`, "Content-Type": "application/json" });

  return {
  id: "korapay",
  label: "Korapay",

  async initialize({ reference, userId, email, phone, amountKobo, returnUrl }) {
    const appUrl = process.env.APP_URL || "";
    const json = await gatewayFetch(`${BASE}/charges/initialize`, {
      method: "POST",
      headers: auth(),
      body: JSON.stringify({
        reference,
        amount: amountKobo / 100, // Korapay uses naira
        currency: "NGN",
        redirect_url: returnUrl,
        notification_url: `${appUrl}/api/webhooks/korapay`,
        customer: { email, name: email.split("@")[0], ...(phone ? { phone } : {}) },
        metadata: { userId },
      }),
    });
    const url = json?.data?.checkout_url;
    if (!url) throw new Error("Korapay did not return a checkout URL");
    return { checkoutUrl: url };
  },

  parseWebhook(rawBody, headers) {
    // Korapay signs only the `data` object of the payload (HMAC-SHA256, secret key).
    const body = JSON.parse(rawBody);
    const sig = headers.get("x-korapay-signature") || "";
    if (!secret() || !safeCompare(hmacHex("sha256", secret(), JSON.stringify(body?.data ?? {})), sig)) {
      return null;
    }
    const d = body?.data;
    if (body?.event === "charge.success" && d?.status === "success") {
      return {
        kind: "success",
        reference: d.reference,
        paidKobo: Math.round(Number(d.amount) * 100),
        userId: d.metadata?.userId,
      };
    }
    if (body?.event === "charge.failed") return { kind: "failed", reference: d.reference };
    return { kind: "ignore" };
  },

  async verify(reference) {
    const json = await gatewayFetch(`${BASE}/charges/${encodeURIComponent(reference)}`, {
      headers: auth(),
    });
    const d = json?.data;
    if (d?.status === "success") {
      return { status: "success", paidKobo: Math.round(Number(d.amount) * 100) };
    }
    if (d?.status === "failed") return { status: "failed" };
    return { status: "pending" };
  },
};
}
