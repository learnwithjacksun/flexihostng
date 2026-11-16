import { ProviderError, type NumbersClient, type ProviderConfig } from "./types";

const FRIENDLY: Record<string, string> = {
  NO_NUMBERS: "No numbers are available for that selection right now",
  NO_BALANCE: "This service is temporarily unavailable. Please try again later",
  BAD_SERVICE: "Unknown service",
  BAD_COUNTRY: "Unknown country",
  MAX_PRICE_EXCEEDED: "The price changed. Please refresh and try again",
  RENTAL_ERROR_TRY_AGAIN: "Couldn't allocate a number. You were not charged, try again",
  TOO_MANY_REQUESTS: "Too many requests, please wait a moment",
  BAD_KEY: "Provider configuration error",
};

/** Turn the various list shapes (array or code->name map) into [{code,name}]. */
function normalizeList(json: unknown): { code: string; name: string }[] {
  let src: unknown = json;
  if (src && !Array.isArray(src) && typeof src === "object") {
    const o = src as Record<string, unknown>;
    for (const k of ["services", "countries", "data", "result", "list"]) {
      if (o[k] && typeof o[k] === "object") {
        src = o[k];
        break;
      }
    }
  }
  const out: { code: string; name: string }[] = [];
  const pick = (v: Record<string, unknown>, fallback: string) => ({
    code: String(v.code ?? v.id ?? v.service ?? v.country ?? fallback),
    name: String(v.name ?? v.title ?? v.eng ?? v.en ?? v.label ?? fallback),
  });
  if (Array.isArray(src)) {
    for (const item of src) {
      if (item && typeof item === "object") out.push(pick(item as Record<string, unknown>, ""));
    }
  } else if (src && typeof src === "object") {
    for (const [k, v] of Object.entries(src as Record<string, unknown>)) {
      if (typeof v === "string") out.push({ code: k, name: v });
      else if (v && typeof v === "object") out.push(pick(v as Record<string, unknown>, k));
    }
  }
  return out.filter((x) => x.code && x.code !== "status").sort((a, b) => a.name.localeCompare(b.name));
}

/** YoungPG Virtual: SMS-Activate-style `handler_api.php` over GET. */
export function youngpgNumbers(cfg: ProviderConfig): NumbersClient {
  async function call(params: Record<string, string>) {
    const qs = new URLSearchParams({ api_key: cfg.apiKey, ...params });
    let res: Response;
    try {
      res = await fetch(`${cfg.baseUrl}?${qs}`, { signal: AbortSignal.timeout(30_000) });
    } catch {
      throw new ProviderError("Provider unreachable", true);
    }
    const text = (await res.text()).trim();
    if (!res.ok && !text) throw new ProviderError(`Provider error (${res.status})`, res.status >= 500);
    return text;
  }

  async function callJson(params: Record<string, string>) {
    const text = await call(params);
    try {
      const json = JSON.parse(text);
      if (json?.status === "error") throw new ProviderError(String(json.message ?? json.error ?? "Provider error"));
      return json;
    } catch (e) {
      if (e instanceof ProviderError) throw e;
      throw new ProviderError(FRIENDLY[text] || "Unexpected provider response");
    }
  }

  return {
    async balance() {
      const t = await call({ action: "getBalance" });
      if (!t.startsWith("ACCESS_BALANCE:")) throw new ProviderError(FRIENDLY[t] || t);
      return { balance: Number(t.split(":")[1]) };
    },
    async services() {
      return normalizeList(await callJson({ action: "getServicesList" }));
    },
    async countries() {
      return normalizeList(await callJson({ action: "getCountries" })).map((c) => ({ id: c.code, name: c.name }));
    },
    async price(service, country) {
      const json = await callJson({ action: "getPrice", service, country });
      return { cost: Number(json.cost ?? 0), count: Number(json.count ?? 0) };
    },
    async rent({ service, country, orderId }) {
      const t = await call({
        action: "getNumber",
        service,
        country,
        order_id: orderId.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 24),
      });
      const m = /^ACCESS_NUMBER:([^:]+):(.+)$/.exec(t);
      if (!m) {
        // Our own order_id makes a retry safe, but until we know the outcome stay conservative.
        throw new ProviderError(FRIENDLY[t] || "Could not get a number", false);
      }
      return { externalId: m[1], phone: m[2] };
    },
    async status(externalId) {
      const t = await call({ action: "getStatus", id: externalId });
      if (t.startsWith("STATUS_OK")) return { state: "ok", code: t.split(":")[1] };
      if (t.startsWith("STATUS_CANCEL")) return { state: "cancel" };
      return { state: "wait" };
    },
    async setStatus(externalId, status) {
      const t = await call({ action: "setStatus", id: externalId, status: String(status) });
      return t.startsWith("ACCESS_");
    },
  };
}
