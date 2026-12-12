"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Badge, smallBtn, when } from "@/components/admin/ui";
import { DataTable, FilterBar, toQuery, type Column } from "@/components/admin/data-table";
import OrderStatus from "@/components/order-status";
import CopyButton from "@/components/ui/copy-button";
import { api } from "@/lib/api-client";
import { formatNaira } from "@/lib/money";

type O = {
  id: string;
  reference: string;
  kind: string;
  source?: string;
  title: string;
  price: number;
  status: string;
  refunded: boolean;
  error: string | null;
  user: string;
  createdAt: string;
};
type Resp = { items: O[]; total: number; totalPages: number; pageSize: number };

const kindLabel: Record<string, string> = { smm: "Boosting", numbers: "Numbers", accounts: "Accounts" };

/** Orders table with filters. Pass `userId` to scope it to one user (user-details page). */
export default function OrdersTable({ userId }: { userId?: string }) {
  const queryClient = useQueryClient();
  const [f, setF] = useState<Record<string, string>>({ search: "", status: "", kind: "", from: "", to: "" });
  const [page, setPage] = useState(1);
  const set = (k: string, v: string) => {
    setF((x) => ({ ...x, [k]: v }));
    setPage(1);
  };

  const { data, isPending } = useQuery({
    queryKey: ["admin-orders", userId, f, page],
    queryFn: () => api<Resp>(`/api/admin/orders?${toQuery({ ...f, userId, page })}`),
    placeholderData: (prev) => prev,
  });

  const refund = useMutation({
    mutationFn: (id: string) => api(`/api/admin/orders/${id}/refund`, {}),
    onSuccess: () => {
      toast.success("Refunded");
      queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
      queryClient.invalidateQueries({ queryKey: ["admin-user"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const columns: Column<O>[] = [
    {
      key: "order",
      header: "Order",
      cell: (o) => (
        <div className="min-w-0">
          <p className="max-w-64 truncate font-medium">{o.title}</p>
          <p className="flex items-center gap-1.5 text-xs text-muted">
            <span>{o.reference}</span>
            <CopyButton text={o.reference} variant="icon" className="!size-6" />
          </p>
          {o.error && <p className="max-w-64 truncate text-xs text-red-500">{o.error}</p>}
        </div>
      ),
    },
    ...(userId ? [] : [{ key: "user", header: "User", hideOnMobile: true, cell: (o: O) => <span className="block max-w-48 truncate">{o.user}</span> }]),
    {
      key: "kind",
      header: "Service",
      hideOnMobile: true,
      cell: (o) => (
        <span className="inline-flex flex-wrap items-center gap-1">
          <Badge tone="blue">{kindLabel[o.kind] ?? o.kind}</Badge>
          {/* Where it was placed: website orders get no badge; bot and API orders are labelled */}
          {o.source === "api" && <Badge tone="brand">API</Badge>}
          {o.source === "bot" && <Badge tone="gray">Telegram</Badge>}
          {o.source === "whatsapp" && <Badge tone="green">WhatsApp</Badge>}
        </span>
      ),
    },
    { key: "price", header: "Amount", align: "right", cell: (o) => <b>{formatNaira(o.price)}</b> },
    { key: "status", header: "Status", cell: (o) => <OrderStatus status={o.status} /> },
    { key: "date", header: "Date", hideOnMobile: true, cell: (o) => <span className="text-muted">{when(o.createdAt)}</span> },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (o) =>
        !o.refunded && o.status !== "completed" ? (
          <button
            type="button"
            disabled={refund.isPending}
            onClick={() => confirm(`Refund ${formatNaira(o.price)} to ${o.user}?`) && refund.mutate(o.id)}
            className={smallBtn}
          >
            Refund
          </button>
        ) : null,
    },
  ];

  return (
    <div>
      <p className="mb-4 text-sm text-muted">
        Orders marked <b>under review</b> had an unconfirmed provider response: check the provider&apos;s own order list, then refund if nothing was delivered.
      </p>
      <FilterBar
        values={f}
        onChange={set}
        search={{ key: "search", placeholder: userId ? "Search reference or title" : "Search reference, title or user email" }}
        filters={[
          {
            key: "status",
            type: "select",
            label: "All statuses",
            options: ["review", "active", "processing", "completed", "failed", "refunded"].map((s) => ({ value: s, label: s === "review" ? "Under review" : s[0].toUpperCase() + s.slice(1) })),
          },
          { key: "kind", type: "select", label: "All services", options: [{ value: "smm", label: "Boosting" }, { value: "numbers", label: "Numbers" }, { value: "accounts", label: "Accounts" }] },
          { key: "from", type: "date", label: "From" },
          { key: "to", type: "date", label: "To" },
        ]}
      />
      <DataTable
        columns={columns}
        rows={data?.items}
        rowKey={(o) => o.id}
        loading={isPending}
        empty="No orders match these filters."
        page={page}
        totalPages={data?.totalPages ?? 1}
        total={data?.total}
        pageSize={data?.pageSize}
        onPage={setPage}
      />
    </div>
  );
}
