import { creditTopup, failTopup } from "@/lib/wallet";
import { getGateway } from "./index";

/** Shared webhook handler. The raw body is read before any JSON parsing so the signature matches. */
export async function handleWebhook(gatewayId: string, request: Request) {
  // anyState: still settle in-flight payments even if an admin has since disabled the gateway.
  const gateway = await getGateway(gatewayId, { anyState: true });
  if (!gateway) {
    console.warn(`[webhook:${gatewayId}] gateway not configured`);
    return new Response("Gateway not configured", { status: 400 });
  }

  const raw = await request.text();

  let event;
  try {
    event = gateway.parseWebhook(raw, request.headers);
  } catch (err) {
    console.error(`[webhook:${gatewayId}] unparseable payload`, err);
    return new Response("Bad payload", { status: 400 });
  }
  if (!event) {
    console.warn(`[webhook:${gatewayId}] invalid signature`);
    return new Response("Invalid signature", { status: 400 });
  }

  try {
    if (event.kind === "success") {
      const result = await creditTopup(event.reference, {
        paidKobo: event.paidKobo,
        userId: event.userId,
      });
      console.info(`[webhook:${gatewayId}] ${event.reference} -> ${result}`);
    } else if (event.kind === "failed") {
      await failTopup(event.reference);
    }
  } catch (err) {
    // Non-200 so the gateway retries; crediting is idempotent.
    console.error(`[webhook:${gatewayId}] processing failed`, err);
    return new Response("Processing error", { status: 500 });
  }

  return new Response("OK", { status: 200 });
}
