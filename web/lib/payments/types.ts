export type GatewayId = "paystack" | "korapay" | "questpay";

export type InitializeInput = {
  reference: string;
  userId: string;
  email: string;
  phone?: string | null;
  amountKobo: number;
  returnUrl: string;
};

export type WebhookEvent =
  | { kind: "success"; reference: string; paidKobo?: number; userId?: string }
  | { kind: "failed"; reference: string }
  | { kind: "ignore" };

export type VerifyResult = { status: "success" | "failed" | "pending"; paidKobo?: number };

export type GatewayCredentials = { secret: string; baseUrl?: string };

export interface PaymentGateway {
  id: GatewayId;
  label: string;
  initialize(input: InitializeInput): Promise<{ checkoutUrl: string }>;
  /** Returns null when the signature is invalid (respond 400). */
  parseWebhook(rawBody: string, headers: Headers): WebhookEvent | null;
  verify(reference: string): Promise<VerifyResult>;
}
