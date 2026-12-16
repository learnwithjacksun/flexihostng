import { ProviderError, type ExternalSmmService, type ProviderConfig, type SmmClient } from "./types";

/**
 * Standard SMM panel "API v2" (Perfect Panel and most panels):
 * POST form-encoded to the API URL with `key` + `action`.
 */
export function smmV2(cfg: ProviderConfig): SmmClient {
  async function call(params: Record<string, string | number>) {
    let res: Response;
    try {
      res = await fetch(cfg.baseUrl, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ key: cfg.apiKey, ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])) }),
        signal: AbortSignal.timeout(30_000),
      });
    } catch {
      throw new ProviderError("Provider unreachable", true);
    }
    const json = await res.json().catch(() => null);
    if (json && !Array.isArray(json) && json.error) throw new ProviderError(String(json.error));
    if (!res.ok) throw new ProviderError(`Provider error (${res.status})`, res.status >= 500);
    return json;
  }

  return {
    async listServices() {
      const list = await call({ action: "services" });
      if (!Array.isArray(list)) throw new ProviderError("Unexpected services response");
      return list.map(
        (s): ExternalSmmService => ({
          externalId: String(s.service),
          name: String(s.name),
          category: String(s.category || "Other"),
          rate: Number(s.rate),
          min: Number(s.min) || 1,
          max: Number(s.max) || 1,
          ...(s.type ? { type: String(s.type) } : {}),
        }),
      );
    },
    async placeOrder({ serviceId, link, quantity }) {
      const json = await call({ action: "add", service: serviceId, link, quantity });
      if (!json?.order) throw new ProviderError("Provider did not return an order id", true);
      return { externalId: String(json.order) };
    },
    async orderStatus(externalId) {
      const json = await call({ action: "status", order: externalId });
      return { status: String(json?.status ?? ""), remains: json?.remains !== undefined ? Number(json.remains) : undefined };
    },
    async balance() {
      const json = await call({ action: "balance" });
      return { balance: Number(json?.balance), currency: json?.currency };
    },
  };
}
