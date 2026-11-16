import { createHmac, timingSafeEqual } from "node:crypto";

export const hmacHex = (algo: "sha256" | "sha512", secret: string, data: string) =>
  createHmac(algo, secret).update(data).digest("hex");

export function safeCompare(a: string, b: string) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export async function gatewayFetch(url: string, init: RequestInit) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(20_000) });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    console.error(`[payments] ${url} -> ${res.status}`, json);
    throw new Error("Payment provider rejected the request");
  }
  return json;
}
