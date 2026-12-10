"use client";

import { Suspense, use } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import NumberCountdown from "@/components/number-countdown";
import OrderStatus from "@/components/order-status";
import CopyButton from "@/components/ui/copy-button";
import RequireAuth from "@/components/require-auth";
import { api } from "@/lib/api-client";
import { formatNaira } from "@/lib/money";
import { useCountdown } from "@/lib/use-countdown";
import type { OrderView } from "../page";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border py-3 last:border-b-0">
      <span className="text-sm text-muted">{label}</span>
      <span className="min-w-0 break-all text-right text-sm font-medium">{children}</span>
    </div>
  );
}

function OrderDetail({ id }: { id: string }) {
  const queryClient = useQueryClient();
  const { data, isPending, error } = useQuery({
    queryKey: ["order", id],
    queryFn: () => api<{ order: OrderView }>(`/api/orders/${id}`).then((r) => r.order),
    // Keep polling while the provider may still be working (number codes, boosting progress).
    refetchInterval: (q) => (q.state.data?.status === "active" ? 5000 : false),
  });

  const cancel = useMutation({
    mutationFn: () => api(`/api/orders/${id}/cancel`, {}),
    onSuccess: () => {
      toast.success("Cancelled and refunded");
      queryClient.invalidateQueries({ queryKey: ["order", id] });
      queryClient.invalidateQueries({ queryKey: ["me"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // While a number waits for its code, count down to expiry. At zero, refetch right away:
  // the server cancels the rental and refunds, and the wallet balance updates.
  const waiting = data?.kind === "numbers" && data.status === "active" && !data.code;
  const { expired } = useCountdown(waiting ? data.expiresAt : null, () => {
    queryClient
      .invalidateQueries({ queryKey: ["order", id] })
      .then(() => queryClient.invalidateQueries({ queryKey: ["me"] }));
  });

  if (isPending) return <p className="text-muted">Loading…</p>;
  if (error || !data) return <p className="text-muted">Order not found.</p>;
  const o = data;

  return (
    <div className="max-w-xl">
      <Link href="/orders" className="text-sm text-muted hover:text-foreground">
        ← All orders
      </Link>
      <div className="mt-3 flex items-start justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight">{o.title}</h1>
        <OrderStatus status={o.status} />
      </div>

      {o.kind === "numbers" && o.status !== "refunded" && o.status !== "failed" && (
        <div className="mt-6 rounded-3xl border border-border bg-surface p-6">
          <p className="text-xs text-muted">Your number</p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <span className="text-2xl font-bold">{o.phone ? `+${o.phone.replace(/^\+/, "")}` : "-"}</span>
            {o.phone && <CopyButton text={`+${o.phone.replace(/^\+/, "")}`} label="Copy number" />}
          </div>
          <p className="mt-5 text-xs text-muted">SMS code</p>
          {o.code ? (
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <span className="text-3xl font-bold tracking-widest">{o.code}</span>
              <CopyButton text={o.code} label="Copy code" />
            </div>
          ) : (
            <p className="mt-1 text-sm text-muted">Waiting for the code… this updates automatically.</p>
          )}
          {waiting && o.expiresAt && <NumberCountdown expiresAt={o.expiresAt} />}
          {waiting && !expired && (
            <button
              type="button"
              disabled={cancel.isPending}
              onClick={() => cancel.mutate()}
              className="mt-5 rounded-full border border-border px-5 py-2.5 text-sm font-semibold hover:bg-background disabled:opacity-60"
            >
              {cancel.isPending ? "Cancelling…" : "Cancel and refund"}
            </button>
          )}
        </div>
      )}

      {o.kind === "numbers" && o.status === "refunded" && !o.code && (
        <div className="mt-6 rounded-3xl border border-border bg-surface p-6">
          <p className="text-xs text-muted">Your number</p>
          <p className="mt-1 text-lg font-semibold text-muted line-through">
            {o.phone ? `+${o.phone.replace(/^\+/, "")}` : "-"}
          </p>
          <p className="mt-3 text-sm">
            No code was received for this number before it expired or was cancelled, so{" "}
            <span className="font-semibold">{formatNaira(o.price)}</span> was refunded to your wallet.
          </p>
          <Link href="/numbers" className="mt-4 inline-block rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-ink-foreground">
            Get another number
          </Link>
        </div>
      )}

      {o.kind === "accounts" && o.accounts && (
        <div className="mt-6 rounded-3xl border border-border bg-surface p-6">
          <p className="text-sm font-semibold">Your accounts</p>
          <ul className="mt-3 space-y-2">
            {o.accounts.map((a, i) => (
              <li key={i} className="flex items-center justify-between gap-3 rounded-2xl bg-background px-4 py-3">
                <code className="min-w-0 break-all text-xs">{a}</code>
                <CopyButton text={a} />
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">Save these credentials now and change the passwords after logging in.</p>
        </div>
      )}

      {o.status === "review" && (
        <p className="mt-6 rounded-2xl bg-amber-500/10 p-4 text-sm text-amber-700">
          We couldn&apos;t confirm this order with the provider. Our team is reviewing it and you&apos;ll be refunded if it
          didn&apos;t go through. Contact support with reference {o.reference}.
        </p>
      )}

      <div className="mt-6 rounded-3xl border border-border px-5">
        <Row label="Reference">{o.reference}</Row>
        <Row label="Amount">{formatNaira(o.price)}</Row>
        {o.kind === "smm" && (
          <>
            <Row label="Quantity">{o.quantity.toLocaleString()}</Row>
            {o.link && <Row label="Link">{o.link}</Row>}
            {o.providerStatus && <Row label="Progress">{o.providerStatus}</Row>}
          </>
        )}
        {o.kind === "accounts" && <Row label="Quantity">{o.quantity}</Row>}
        {o.refunded && <Row label="Refund">Refunded to wallet</Row>}
        <Row label="Placed">{new Date(o.createdAt).toLocaleString("en-NG")}</Row>
      </div>
    </div>
  );
}

function OrderRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <RequireAuth>{() => <OrderDetail id={id} />}</RequireAuth>;
}

export default function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <OrderRoute params={params} />
    </Suspense>
  );
}
