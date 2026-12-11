import { decrypt } from "@/lib/crypto";
import { numberExpiresAt } from "@/lib/numbers";
import type { OrderDoc } from "@/models/order";

type O = OrderDoc & { _id: unknown; createdAt?: Date; updatedAt?: Date };

/**
 * The order as the developer API and webhooks expose it: snake_case, amounts in kobo.
 * Account credentials are included only with `withSecret` (API reads by the owner), never in webhooks.
 */
export function toPublicOrder(o: O, opts: { withSecret?: boolean } = {}) {
  const meta = (o.meta ?? {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" && v ? v : null);

  const base = {
    id: String(o._id),
    reference: o.reference,
    client_ref: o.clientRef ?? null,
    kind: o.kind === "smm" ? "boosting" : o.kind,
    status: o.status,
    title: o.title,
    quantity: o.quantity ?? 1,
    price_kobo: o.price,
    currency: "NGN",
    refunded: !!o.refunded,
    source: o.source ?? "web",
    created_at: o.createdAt ? new Date(o.createdAt).toISOString() : null,
    updated_at: o.updatedAt ? new Date(o.updatedAt).toISOString() : null,
  };

  if (o.kind === "numbers") {
    const expires = numberExpiresAt({ kind: o.kind, meta: o.meta, createdAt: o.createdAt });
    return {
      ...base,
      number: {
        // Providers return digits only; expose E.164 like the website does.
        phone: str(meta.phone) ? `+${String(meta.phone).replace(/^\+/, "")}` : null,
        code: str(meta.code),
        service: str(meta.service),
        country: str(meta.country),
        expires_at: expires ? expires.toISOString() : null,
      },
    };
  }

  if (o.kind === "smm") {
    return {
      ...base,
      boosting: {
        service_id: str(meta.smmServiceId),
        link: str(meta.link),
        remains: typeof meta.remains === "number" ? meta.remains : null,
        provider_status: str(meta.providerStatus),
      },
    };
  }

  let credentials: string[] | undefined;
  if (opts.withSecret && o.secretEnc) {
    try {
      credentials = JSON.parse(decrypt(o.secretEnc));
    } catch {
      credentials = undefined;
    }
  }
  return {
    ...base,
    accounts: {
      slug: str(meta.slug),
      ...(opts.withSecret ? { credentials: credentials ?? [] } : {}),
    },
  };
}

export type PublicOrder = ReturnType<typeof toPublicOrder>;
