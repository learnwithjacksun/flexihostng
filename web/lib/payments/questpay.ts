import { gatewayFetch, hmacHex, safeCompare } from "./util";
import type { GatewayCredentials, PaymentGateway } from "./types";

export function questpay({ secret, baseUrl }: GatewayCredentials): PaymentGateway {
  const base = () => (baseUrl || "https://payments-backend.questlabs.cc/api").replace(/\/+$/, "");
  const key = () => secret;
  const auth = () => ({ Authorization: `Bearer ${secret}`, "Content-Type": "application/json" });

  return {
  id: "questpay",
  label: "Questpay",

  async initialize({ reference, userId, email, amountKobo, returnUrl }) {
    const json = await gatewayFetch(`${base()}/v1/checkout/initialize`, {
      method: "POST",
      headers: auth(),
      body: JSON.stringify({
        reference,
        email,
        amount: amountKobo / 100, // naira
        description: "Wallet top-up",
        metadata: { userId },
        return_url: returnUrl,
      }),
    });
    const url = json?.data?.checkout_url;
    if (!url) throw new Error("Questpay did not return a checkout URL");
    return { checkoutUrl: url };
  },

  parseWebhook(rawBody, headers) {
    // Sign-check the exact raw string Questpay POSTed (HMAC-SHA256 with the API key).
    const sig = headers.get("x-questpay-signature") || "";
    if (!key() || !safeCompare(hmacHex("sha256", key(), rawBody), sig)) return null;

    const body = JSON.parse(rawBody);
    const d = body?.data;
    const event = headers.get("x-questpay-event") || body?.event;

    if (event === "payment.received" && d?.status === "success") {
      if (!d.checkout) {
        // Not linked to a checkout session: never guess who to credit from the amount.
        console.warn(`[questpay] payment ${d.reference} has no checkout link; ignoring`);
        return { kind: "ignore" };
      }
      const gross = d.payment?.amountPaid ?? d.fees?.grossAmount ?? d.amount;
      return {
        kind: "success",
        reference: d.reference,
        paidKobo: Math.round(Number(gross) * 100),
        userId: d.metadata?.userId,
      };
    }
    if (event === "checkout.failed") return { kind: "failed", reference: d.reference };
    return { kind: "ignore" };
  },

  async verify(reference) {
    const json = await gatewayFetch(`${base()}/v1/checkout/verify/${encodeURIComponent(reference)}`, {
      headers: auth(),
    });
    // Response shape isn't documented in detail; accept the common success spellings.
    const d = json?.data;
    const status = String(d?.status ?? "").toLowerCase();
    if (["success", "successful", "paid", "completed"].includes(status)) {
      const paid = d?.payment?.amountPaid ?? d?.amount;
      return { status: "success", paidKobo: paid !== undefined ? Math.round(Number(paid) * 100) : undefined };
    }
    if (["failed", "expired", "cancelled"].includes(status)) return { status: "failed" };
    return { status: "pending" };
  },
};
}
