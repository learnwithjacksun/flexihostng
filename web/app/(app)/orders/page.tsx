"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CountdownBadge } from "@/components/number-countdown";
import OrderStatus from "@/components/order-status";
import RequireAuth from "@/components/require-auth";
import { api } from "@/lib/api-client";
import { formatNaira } from "@/lib/money";

export type OrderView = {
  id: string;
  kind: "smm" | "numbers" | "accounts";
  reference: string;
  title: string;
  quantity: number;
  price: number;
  status: string;
  refunded: boolean;
  phone: string | null;
  code: string | null;
  link: string | null;
  providerStatus: string | null;
  accounts?: string[];
  createdAt: string;
  /** Number orders only: when the rental stops accepting codes. */
  expiresAt: string | null;
};

const isWaitingNumber = (o: OrderView) => o.kind === "numbers" && o.status === "active" && !o.code && !!o.expiresAt;

function OrderList() {
  const [page, setPage] = useState(1);
  const { data, isPending } = useQuery({
    queryKey: ["orders", page],
    queryFn: () => api<{ items: OrderView[]; totalPages: number }>(`/api/orders?page=${page}`),
    // Keep codes and expiries fresh while a number on this page is still waiting.
    refetchInterval: (q) => (q.state.data?.items.some(isWaitingNumber) ? 15_000 : false),
  });

  return (
    <div>
      <h1 className="text-3xl font-bold tracking-tight">My orders</h1>
      <p className="mt-2 text-muted">Boosting orders, numbers and accounts you&apos;ve bought.</p>

      <div className="mt-8 overflow-hidden rounded-3xl border border-border">
        {isPending && <p className="p-8 text-center text-muted">Loading…</p>}
        {data?.items.length === 0 && <p className="p-8 text-center text-muted">No orders yet.</p>}
        {data?.items.map((o) => (
          <Link
            key={o.id}
            href={`/orders/${o.id}`}
            className="flex items-center justify-between gap-4 border-b border-border px-5 py-4 last:border-b-0 hover:bg-surface"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{o.title}</p>
              <p className="mt-0.5 text-xs text-muted">
                {new Date(o.createdAt).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-sm font-bold">{formatNaira(o.price)}</p>
              <div className="mt-1">
                <OrderStatus status={o.status} />
              </div>
              {isWaitingNumber(o) && (
                <div className="mt-1">
                  <CountdownBadge expiresAt={o.expiresAt!} />
                </div>
              )}
            </div>
          </Link>
        ))}
      </div>

      {data && data.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-full border border-border px-4 py-2 disabled:opacity-40">
            Previous
          </button>
          <span className="text-muted">
            Page {page} of {data.totalPages}
          </span>
          <button type="button" disabled={page >= data.totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-full border border-border px-4 py-2 disabled:opacity-40">
            Next
          </button>
        </div>
      )}
    </div>
  );
}

export default function OrdersPage() {
  return <RequireAuth>{() => <OrderList />}</RequireAuth>;
}
