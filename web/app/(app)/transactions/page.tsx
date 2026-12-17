"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import RequireAuth from "@/components/require-auth";
import { formatNaira } from "@/lib/money";

type Tx = {
  id: string;
  type: "topup" | "purchase" | "refund" | "admin_credit" | "admin_debit" | "bonus" | "referral";
  status: "pending" | "success" | "failed";
  amount: number;
  gateway: string | null;
  reference: string;
  description: string | null;
  createdAt: string;
};

const statusStyle: Record<Tx["status"], string> = {
  success: "bg-green-500/15 text-green-600",
  pending: "bg-amber-500/15 text-amber-600",
  failed: "bg-red-500/15 text-red-500",
};

const typeLabel: Record<Tx["type"], string> = {
  topup: "Wallet top-up",
  purchase: "Purchase",
  refund: "Refund",
  admin_credit: "Account credit",
  admin_debit: "Account debit",
  bonus: "Bonus",
  referral: "Referral reward",
};

function TransactionList() {
  const [page, setPage] = useState(1);
  const { data, isPending } = useQuery({
    queryKey: ["transactions", page],
    queryFn: async () => {
      const res = await fetch(`/api/transactions?page=${page}`);
      return res.json() as Promise<{ items: Tx[]; totalPages: number }>;
    },
  });

  return (
    <div>
      <h1 className="text-3xl font-bold tracking-tight">Transactions</h1>
      <p className="mt-2 text-muted">Your wallet top-ups, purchases and refunds.</p>

      <div className="mt-8 overflow-hidden rounded-3xl border border-border">
        {isPending && <p className="p-8 text-center text-muted">Loading…</p>}
        {data && data.items.length === 0 && (
          <p className="p-8 text-center text-muted">No transactions yet.</p>
        )}
        {data?.items.map((t) => (
          <div
            key={t.id}
            className="flex items-center justify-between gap-4 border-b border-border px-5 py-4 last:border-b-0"
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold">{t.description || typeLabel[t.type]}</p>
              <p className="mt-0.5 truncate text-xs text-muted">
                {new Date(t.createdAt).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}
                {t.gateway ? ` · ${t.gateway}` : ""}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-sm font-bold">
                {t.type === "purchase" || t.type === "admin_debit" ? "-" : "+"}
                {formatNaira(t.amount)}
              </p>
              <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusStyle[t.status]}`}>
                {t.status}
              </span>
            </div>
          </div>
        ))}
      </div>

      {data && data.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-full border border-border px-4 py-2 disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-muted">
            Page {page} of {data.totalPages}
          </span>
          <button
            type="button"
            disabled={page >= data.totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-full border border-border px-4 py-2 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}

export default function TransactionsPage() {
  return <RequireAuth>{() => <TransactionList />}</RequireAuth>;
}
