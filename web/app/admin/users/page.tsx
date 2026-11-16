"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Badge, PageHeader, when } from "@/components/admin/ui";
import { DataTable, FilterBar, toQuery, type Column } from "@/components/admin/data-table";
import { api } from "@/lib/api-client";
import { formatNaira } from "@/lib/money";

type U = { id: string; email: string; phone: string | null; balance: number; role: string; suspended: boolean; createdAt: string };
type Resp = { items: U[]; total: number; totalPages: number; pageSize: number };

export default function AdminUsers() {
  const router = useRouter();
  const [f, setF] = useState<Record<string, string>>({ search: "", role: "", status: "", sort: "" });
  const [page, setPage] = useState(1);
  const set = (k: string, v: string) => {
    setF((x) => ({ ...x, [k]: v }));
    setPage(1);
  };

  const { data, isPending } = useQuery({
    queryKey: ["admin-users", f, page],
    queryFn: () => api<Resp>(`/api/admin/users?${toQuery({ ...f, page })}`),
    placeholderData: (prev) => prev,
  });

  const columns: Column<U>[] = [
    {
      key: "user",
      header: "User",
      cell: (u) => (
        <div className="min-w-0">
          <p className="max-w-64 truncate font-medium">{u.email}</p>
          <p className="text-xs text-muted">{u.phone ?? "No phone"}</p>
        </div>
      ),
    },
    { key: "role", header: "Role", hideOnMobile: true, cell: (u) => (u.role === "admin" ? <Badge tone="brand">Admin</Badge> : <Badge>User</Badge>) },
    { key: "status", header: "Status", cell: (u) => (u.suspended ? <Badge tone="red">Suspended</Badge> : <Badge tone="green">Active</Badge>) },
    { key: "balance", header: "Balance", align: "right", cell: (u) => <b>{formatNaira(u.balance)}</b> },
    { key: "joined", header: "Joined", hideOnMobile: true, cell: (u) => <span className="text-muted">{when(u.createdAt)}</span> },
  ];

  return (
    <div>
      <PageHeader title="Users" subtitle={data ? `${data.total.toLocaleString()} users` : undefined} />
      <FilterBar
        values={f}
        onChange={set}
        search={{ key: "search", placeholder: "Search email or phone" }}
        filters={[
          { key: "role", type: "select", label: "All roles", options: [{ value: "admin", label: "Admins" }, { value: "user", label: "Users" }] },
          { key: "status", type: "select", label: "All statuses", options: [{ value: "active", label: "Active" }, { value: "suspended", label: "Suspended" }] },
          {
            key: "sort",
            type: "select",
            label: "Newest first",
            width: "w-44",
            options: [{ value: "oldest", label: "Oldest first" }, { value: "balance", label: "Highest balance" }],
          },
        ]}
      />
      <DataTable
        columns={columns}
        rows={data?.items}
        rowKey={(u) => u.id}
        loading={isPending}
        empty="No users match these filters."
        onRowClick={(u) => router.push(`/admin/users/${u.id}`)}
        page={page}
        totalPages={data?.totalPages ?? 1}
        total={data?.total}
        pageSize={data?.pageSize}
        onPage={setPage}
      />
    </div>
  );
}
