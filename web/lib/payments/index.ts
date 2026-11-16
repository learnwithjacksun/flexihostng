import { getGatewayConfig } from "./config";
import { korapay } from "./korapay";
import { paystack } from "./paystack";
import { questpay } from "./questpay";
import type { GatewayId, PaymentGateway } from "./types";

export const gatewayIds: GatewayId[] = ["paystack", "korapay", "questpay"];

const factories = { paystack, korapay, questpay };
const labels: Record<GatewayId, string> = { paystack: "Paystack", korapay: "Korapay", questpay: "Questpay" };

export const isGatewayId = (id: string): id is GatewayId => (gatewayIds as string[]).includes(id);

/**
 * Resolve a gateway with its effective credentials. By default only enabled + configured
 * gateways are returned (use for starting checkouts). Webhooks and verification pass
 * `{ anyState: true }` so in-flight payments still settle if an admin disables a gateway.
 */
export async function getGateway(id: string, opts: { anyState?: boolean } = {}): Promise<PaymentGateway | null> {
  if (!isGatewayId(id)) return null;
  const cfg = await getGatewayConfig(id);
  if (!cfg.secret) return null;
  if (!opts.anyState && !cfg.enabled) return null;
  return factories[id]({ secret: cfg.secret, baseUrl: cfg.baseUrl });
}

/** For the wallet page: which gateways a user can pick right now. */
export async function listGateways() {
  return Promise.all(
    gatewayIds.map(async (id) => {
      const cfg = await getGatewayConfig(id);
      return { id, label: labels[id], available: cfg.enabled && !!cfg.secret };
    }),
  );
}
