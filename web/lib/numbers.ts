/** One-time (activation) numbers stay usable for about 20 minutes upstream. */
export const NUMBER_TTL_MS = 20 * 60 * 1000;

type ExpiringOrder = { kind: string; meta?: unknown; createdAt?: Date | string | null };

/**
 * When a number order stops accepting codes. Set at rental time in `meta.expiresAt`;
 * older orders without it fall back to `createdAt + TTL`. `null` for other order kinds.
 */
export function numberExpiresAt(order: ExpiringOrder): Date | null {
  if (order.kind !== "numbers") return null;
  const stored = (order.meta as { expiresAt?: unknown } | undefined)?.expiresAt;
  if (typeof stored === "string" || stored instanceof Date) {
    const d = new Date(stored);
    if (!Number.isNaN(d.getTime())) return d;
  }
  if (!order.createdAt) return null;
  return new Date(new Date(order.createdAt).getTime() + NUMBER_TTL_MS);
}
