"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Card, PageHeader, isDebit, txLabel, when } from "@/components/admin/ui";
import { DataTable, type Column } from "@/components/admin/data-table";
import OrderStatus from "@/components/order-status";
import { api } from "@/lib/api-client";
import { formatNaira } from "@/lib/money";

type Stats = {
  users: number;
  newUsers7d: number;
  walletLiability: number;
  topups: Record<"today" | "week" | "month", { total: number; count: number }>;
  orders: Record<string, number>;
  sales30d: { kind: string; total: number; count: number }[];
  recentTransactions: { id: string; type: string; status: string; amount: number; user: string; createdAt: string }[];
  recentOrders: { id: string; title: string; status: string; price: number; user: string; createdAt: string }[];
  activity: { id: string; admin: string; action: string; target: string | null; createdAt: string }[];
};

type RecentTx = Stats["recentTransactions"][number];
type RecentOrder = Stats["recentOrders"][number];

const txCols: Column<RecentTx>[] = [
  {
    key: "t",
    header: "Transaction",
    cell: (t) => (
      <div className="min-w-0">
        <p className="font-medium">{txLabel[t.type] ?? t.type}</p>
        <p className="max-w-40 truncate text-xs text-muted">{t.user}</p>
      </div>
    ),
  },
  { key: "a", header: "Amount", align: "right", cell: (t) => <b>{isDebit(t.type) ? "-" : "+"}{formatNaira(t.amount)}</b> },
  { key: "s", header: "Status", cell: (t) => <span className="capitalize text-muted">{t.status}</span> },
];

const orderCols: Column<RecentOrder>[] = [
  {
    key: "o",
    header: "Order",
    cell: (o) => (
      <div className="min-w-0">
        <p className="max-w-48 truncate font-medium">{o.title}</p>
        <p className="max-w-48 truncate text-xs text-muted">{o.user}</p>
      </div>
    ),
  },
  { key: "p", header: "Amount", align: "right", cell: (o) => <b>{formatNaira(o.price)}</b> },
  { key: "s", header: "Status", cell: (o) => <OrderStatus status={o.status} /> },
];

const kindLabel: Record<string, string> = { smm: "Boosting", numbers: "Numbers", accounts: "Accounts" };

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card className="!p-4 sm:!p-5">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 break-words text-lg sm:text-2xl font-bold">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </Card>
  );
}

export default function AdminOverview() {
  const { data, isPending } = useQuery({
    queryKey: ["admin-stats"],
    queryFn: () => api<Stats>("/api/admin/stats"),
    refetchInterval: 60_000,
  });

  if (isPending || !data) return <p className="text-muted">Loading…</p>;
  const review = data.orders.review ?? 0;

  return (
    <div>
      <PageHeader title="Overview" subtitle="How Flexihost is doing right now." />

      {review > 0 && (
        <Link
          href="/admin/orders"
          className="mb-6 flex items-center justify-between rounded-2xl bg-amber-500/10 px-5 py-4 text-sm text-amber-700"
        >
          <span>
            <b>{review}</b> order{review === 1 ? "" : "s"} need review (unconfirmed provider response).
          </span>
          <span className="font-semibold underline">Review</span>
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
        <Stat label="Users" value={data.users.toLocaleString()} hint={`${data.newUsers7d} new in 7 days`} />
        <Stat label="Wallet balances held" value={formatNaira(data.walletLiability)} hint="Owed to users" />
        <Stat label="Top-ups today" value={formatNaira(data.topups.today.total)} hint={`${data.topups.today.count} payments`} />
        <Stat label="Top-ups, last 7 days" value={formatNaira(data.topups.week.total)} hint={`${data.topups.week.count} payments`} />
        <Stat label="Top-ups, last 30 days" value={formatNaira(data.topups.month.total)} hint={`${data.topups.month.count} payments`} />
        <Stat label="Orders in progress" value={String((data.orders.active ?? 0) + (data.orders.processing ?? 0))} />
        <Stat label="Completed orders" value={String(data.orders.completed ?? 0)} />
        <Stat label="Failed / refunded" value={`${data.orders.failed ?? 0} / ${data.orders.refunded ?? 0}`} />
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        <Card>
          <p className="text-sm font-semibold">Sales, last 30 days</p>
          {data.sales30d.length === 0 && <p className="mt-3 text-sm text-muted">No sales yet.</p>}
          <ul className="mt-3 space-y-2">
            {data.sales30d.map((s) => (
              <li key={s.kind} className="flex items-center justify-between text-sm">
                <span>
                  {kindLabel[s.kind] ?? s.kind} <span className="text-muted">({s.count} orders)</span>
                </span>
                <b>{formatNaira(s.total)}</b>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">Recent admin activity</p>
            <Link href="/admin/activity" className="text-xs text-muted underline">
              View all
            </Link>
          </div>
          {data.activity.length === 0 && <p className="mt-3 text-sm text-muted">Nothing yet.</p>}
          <ul className="mt-3 space-y-2">
            {data.activity.map((a) => (
              <li key={a.id} className="text-sm">
                <span className="font-medium">{a.action}</span>
                {a.target && <span className="text-muted"> · {a.target}</span>}
                <p className="text-xs text-muted">
                  {a.admin} · {when(a.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        </Card>

        <section className="min-w-0">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-semibold">Recent transactions</p>
            <Link href="/admin/transactions" className="text-xs text-muted underline">
              View all
            </Link>
          </div>
          <DataTable
            columns={txCols}
            rows={data.recentTransactions}
            rowKey={(t) => t.id}
            empty="No transactions yet."
          />
        </section>

        <section className="min-w-0">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-semibold">Recent orders</p>
            <Link href="/admin/orders" className="text-xs text-muted underline">
              View all
            </Link>
          </div>
          <DataTable
            columns={orderCols}
            rows={data.recentOrders}
            rowKey={(o) => o.id}
            empty="No orders yet."
          />
        </section>
      </div>
    </div>
  );
}
