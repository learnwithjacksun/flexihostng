import { handleWebhook } from "@/lib/payments/webhook";

export async function POST(request: Request) {
  return handleWebhook("questpay", request);
}
