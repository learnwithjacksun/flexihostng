"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/admin/ui";
import { DataTable, FilterBar, toQuery } from "@/components/admin/data-table";
import { txColumns, txFilters, type TxResp } from "@/components/admin/tx-columns";
import { api } from "@/lib/api-client";

export default function AdminTransactions() {
  const [f, setF] = useState<Record<string, string>>({ search: "", type: "", status: "", gateway: "", from: "", to: "" });
  const [page, setPage] = useState(1);
  const set = (k: string, v: string) => {
    setF((x) => ({ ...x, [k]: v }));
    setPage(1);
  };

  const { data, isPending } = useQuery({
    queryKey: ["admin-transactions", f, page],
    queryFn: () => api<TxResp>(`/api/admin/transactions?${toQuery({ ...f, page })}`),
    placeholderData: (prev) => prev,
  });

  return (
    <div>
      <PageHeader title="Transactions" subtitle={data ? `${data.total.toLocaleString()} matching transactions` : undefined} />
      <FilterBar values={f} onChange={set} search={{ key: "search", placeholder: "Reference or user email" }} filters={txFilters} />
      <DataTable
        columns={txColumns(true)}
        rows={data?.items}
        rowKey={(t) => t.id}
        loading={isPending}
        empty="No transactions match these filters."
        page={page}
        totalPages={data?.totalPages ?? 1}
        total={data?.total}
        pageSize={data?.pageSize}
        onPage={setPage}
      />
    </div>
  );
}
