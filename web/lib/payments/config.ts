import { decrypt } from "@/lib/crypto";
import { connectDB } from "@/lib/mongodb";
import { PaymentGatewayConfig } from "@/models/payment-gateway";
import type { GatewayId } from "./types";

export type GatewayConfig = {
  enabled: boolean;
  secret: string;
  baseUrl?: string;
  source: "db" | "env" | "none";
};

const ENV_KEYS: Record<GatewayId, string> = {
  paystack: "PAYSTACK_SECRET_KEY",
  korapay: "KORAPAY_SECRET_KEY",
  questpay: "QUESTPAY_API_KEY",
};

const cache = new Map<GatewayId, { at: number; cfg: GatewayConfig }>();
const TTL = 30_000;

export function clearGatewayConfigCache() {
  cache.clear();
}

/**
 * Effective config: the admin-saved (encrypted) DB row wins; env vars are the fallback
 * so existing setups keep working. A DB row can disable a gateway entirely.
 */
export async function getGatewayConfig(id: GatewayId): Promise<GatewayConfig> {
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < TTL) return hit.cfg;

  await connectDB();
  const row = await PaymentGatewayConfig.findOne({ gateway: id }).lean();
  const envSecret = process.env[ENV_KEYS[id]] || "";
  const envBase = id === "questpay" ? process.env.QUESTPAY_BASE_URL : undefined;

  let secret = "";
  let source: GatewayConfig["source"] = "none";
  if (row?.secretEnc) {
    try {
      secret = decrypt(row.secretEnc);
      source = "db";
    } catch (err) {
      console.error(`[payments] could not decrypt ${id} key (ENCRYPTION_KEY changed?)`, err);
    }
  }
  if (!secret && envSecret) {
    secret = envSecret;
    source = "env";
  }

  const cfg: GatewayConfig = {
    enabled: row ? row.enabled !== false : !!secret,
    secret,
    baseUrl: row?.baseUrl || envBase || undefined,
    source,
  };
  cache.set(id, { at: Date.now(), cfg });
  return cfg;
}
