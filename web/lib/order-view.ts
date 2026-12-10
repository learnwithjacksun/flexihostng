import { decrypt } from "@/lib/crypto";
import { numberExpiresAt } from "@/lib/numbers";
import type { OrderDoc } from "@/models/order";

type O = OrderDoc & { _id: unknown };

/** Safe shape for the client. Credentials are decrypted only for the owner's own order. */
export function orderView(o: O, opts: { withSecret?: boolean } = {}) {
  let accounts: string[] | undefined;
  if (opts.withSecret && o.secretEnc) {
    try {
      accounts = JSON.parse(decrypt(o.secretEnc));
    } catch {
      accounts = undefined;
    }
  }
  const meta = (o.meta ?? {}) as Record<string, unknown>;
  const createdAt = (o as unknown as { createdAt: Date }).createdAt;
  const expiresAt = numberExpiresAt({ kind: o.kind, meta: o.meta, createdAt });
  return {
    id: String(o._id),
    kind: o.kind,
    reference: o.reference,
    title: o.title,
    quantity: o.quantity,
    price: o.price,
    status: o.status,
    refunded: o.refunded,
    phone: meta.phone ?? null,
    code: meta.code ?? null,
    link: meta.link ?? null,
    providerStatus: meta.providerStatus ?? null,
    accounts,
    createdAt,
    /** Number orders only: when the rental stops accepting codes (ISO string). */
    expiresAt: expiresAt ? expiresAt.toISOString() : null,
  };
}
