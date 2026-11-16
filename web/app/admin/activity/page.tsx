"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PageHeader, when } from "@/components/admin/ui";
import { DataTable, FilterBar, toQuery, type Column } from "@/components/admin/data-table";
import { api } from "@/lib/api-client";

type A = { id: string; admin: string; action: string; target: string | null; meta: Record<string, unknown> | null; createdAt: string };
type Resp = { items: A[]; total: number; totalPages: number; pageSize: number };

const groups = [
  { value: "user", label: "User changes" },
  { value: "provider", label: "Service providers" },
  { value: "payment_gateway", label: "Payment providers" },
  { value: "order", label: "Orders" },
  { value: "admin", label: "Admin security" },
  { value: "settings", label: "Settings" },
];

export default function AdminActivity() {
  const [f, setF] = useState<Record<string, string>>({ search: "", action: "", from: "", to: "" });
  const [page, setPage] = useState(1);
  const set = (k: string, v: string) => {
    setF((x) => ({ ...x, [k]: v }));
    setPage(1);
  };

  const { data, isPending } = useQuery({
    queryKey: ["admin-activity", f, page],
    queryFn: () => api<Resp>(`/api/admin/activity?${toQuery({ ...f, page })}`),
    placeholderData: (prev) => prev,
  });

  const columns: Column<A>[] = [
    { key: "action", header: "Action", cell: (a) => <span className="font-medium">{a.action}</span> },
    { key: "target", header: "Target", hideOnMobile: true, cell: (a) => <span className="block max-w-56 truncate text-muted">{a.target ?? "-"}</span> },
    { key: "admin", header: "Admin", cell: (a) => <span className="block max-w-48 truncate">{a.admin}</span> },
    {
      key: "details",
      header: "Details",
      hideOnMobile: true,
      cell: (a) => (
        <span className="block max-w-72 truncate text-xs text-muted">
          {a.meta && Object.keys(a.meta).length > 0 ? JSON.stringify(a.meta) : "-"}
        </span>
      ),
    },
    { key: "date", header: "When", cell: (a) => <span className="whitespace-nowrap text-muted">{when(a.createdAt)}</span> },
  ];

  return (
    <div>
      <PageHeader title="Activity log" subtitle="Sensitive admin actions. Secrets are never recorded here." />
      <FilterBar
        values={f}
        onChange={set}
        search={{ key: "search", placeholder: "Search admin, action or target" }}
        filters={[
          { key: "action", type: "select", label: "All actions", width: "w-48", options: groups },
          { key: "from", type: "date", label: "From" },
          { key: "to", type: "date", label: "To" },
        ]}
      />
      <DataTable
        columns={columns}
        rows={data?.items}
        rowKey={(a) => a.id}
        loading={isPending}
        empty="No activity matches these filters."
        page={page}
        totalPages={data?.totalPages ?? 1}
        total={data?.total}
        pageSize={data?.pageSize}
        onPage={setPage}
      />
    </div>
  );
}
