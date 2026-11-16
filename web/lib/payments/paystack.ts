import { gatewayFetch, hmacHex, safeCompare } from "./util";
import type { GatewayCredentials, PaymentGateway } from "./types";

const BASE = "https://api.paystack.co";
export function paystack({ secret: key }: GatewayCredentials): PaymentGateway {
  const secret = () => key;
  const auth = () => ({ Authorization: `Bearer ${key}`, "Content-Type": "application/json" });

  return {
  id: "paystack",
  label: "Paystack",

  async initialize({ reference, userId, email, amountKobo, returnUrl }) {
    const json = await gatewayFetch(`${BASE}/transaction/initialize`, {
      method: "POST",
      headers: auth(),
      body: JSON.stringify({
        email,
        amount: amountKobo, // Paystack uses kobo
        reference,
        callback_url: returnUrl,
        metadata: { userId },
      }),
    });
    const url = json?.data?.authorization_url;
    if (!url) throw new Error("Paystack did not return a checkout URL");
    return { checkoutUrl: url };
  },

  parseWebhook(rawBody, headers) {
    const sig = headers.get("x-paystack-signature") || "";
    if (!secret() || !safeCompare(hmacHex("sha512", secret(), rawBody), sig)) return null;

    const body = JSON.parse(rawBody);
    const d = body?.data;
    if (body?.event === "charge.success" && d?.status === "success") {
      return {
        kind: "success",
        reference: d.reference,
        paidKobo: d.amount,
        userId: d.metadata?.userId,
      };
    }
    return { kind: "ignore" };
  },

  async verify(reference) {
    const json = await gatewayFetch(`${BASE}/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: auth(),
    });
    const d = json?.data;
    if (d?.status === "success") return { status: "success", paidKobo: d.amount };
    if (d?.status === "failed" || d?.status === "abandoned") return { status: "failed" };
    return { status: "pending" };
  },
};
}
