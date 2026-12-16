"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Badge, smallBtn } from "@/components/admin/ui";
import { DataTable, FilterBar, toQuery, type Column } from "@/components/admin/data-table";
import { api } from "@/lib/api-client";
import { formatNaira } from "@/lib/money";

type S = {
  id: string;
  name: string;
  category: string;
  provider: string;
  min: number;
  max: number;
  enabled: boolean;
  priceOverrideKobo: number | null;
  fixedMarkupKobo: number | null;
  providerFixedMarkupKobo: number;
  /** Null when the provider has no usable exchange rate (hidden from customers). */
  per1000: number | null;
  /** The panel's service type, when it reports one. */
  type: string | null;
  /** False for types the order form can't send (custom comments, packages…): can't be sold. */
  supported: boolean;
};
type Resp = {
  items: S[];
  categories: string[];
  providers: { id: string; name: string }[];
  total: number;
  totalPages: number;
  pageSize: number;
};

function FixedMarkupCell({ s, onSaved }: { s: S; onSaved: () => void }) {
  const initial = s.fixedMarkupKobo != null ? String(s.fixedMarkupKobo / 100) : "";
  const [value, setValue] = useState(initial);
  const save = useMutation({
    mutationFn: () => api(`/api/admin/services/${s.id}`, { fixedMarkupNaira: value.trim() === "" ? null : Number(value) }, "PATCH"),
    onSuccess: () => {
      toast.success("Fixed markup saved");
      onSaved();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
      <input
        value={value}
        onChange={(e) => setValue(e.target.value.replace(/[^\d.]/g, ""))}
        placeholder={s.providerFixedMarkupKobo ? `${s.providerFixedMarkupKobo / 100} (provider)` : "None"}
        inputMode="decimal"
        aria-label="Fixed markup per 1000 (naira)"
        className="w-28 rounded-full border border-border bg-surface px-3 py-1.5 text-right text-xs outline-none focus:border-brand"
      />
      {value !== initial && (
        <button type="button" disabled={save.isPending} onClick={() => save.mutate()} className={smallBtn}>
          Save
        </button>
      )}
    </div>
  );
}

function PriceCell({ s, onSaved }: { s: S; onSaved: () => void }) {
  const [price, setPrice] = useState(s.priceOverrideKobo != null ? String(s.priceOverrideKobo / 100) : "");
  const dirty = price !== (s.priceOverrideKobo != null ? String(s.priceOverrideKobo / 100) : "");
  const save = useMutation({
    mutationFn: () => api(`/api/admin/services/${s.id}`, { priceOverrideNaira: price.trim() === "" ? null : Number(price) }, "PATCH"),
    onSuccess: () => {
      toast.success("Price saved");
      onSaved();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
      <input
        value={price}
        onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ""))}
        placeholder="Auto"
        inputMode="decimal"
        aria-label="Price override per 1000 (naira)"
        className="w-24 rounded-full border border-border bg-surface px-3 py-1.5 text-right text-xs outline-none focus:border-brand"
      />
      {dirty && (
        <button type="button" disabled={save.isPending} onClick={() => save.mutate()} className={smallBtn}>
          Save
        </button>
      )}
    </div>
  );
}

function Toggle({ s, onSaved }: { s: S; onSaved: () => void }) {
  const toggle = useMutation({
    mutationFn: (enabled: boolean) => api(`/api/admin/services/${s.id}`, { enabled }, "PATCH"),
    onSuccess: onSaved,
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <button
      type="button"
      role="switch"
      aria-checked={s.enabled}
      aria-label={s.enabled ? "Disable service" : "Enable service"}
      disabled={toggle.isPending || (!s.enabled && !s.supported)}
      title={!s.supported ? `"${s.type}" services need details the order form doesn't collect, so they can't be sold` : undefined}
      onClick={() => toggle.mutate(!s.enabled)}
      className={`relative h-6 w-11 rounded-full transition ${s.enabled ? "bg-green-500" : "bg-zinc-400/60"}`}
    >
      <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${s.enabled ? "left-[22px]" : "left-0.5"}`} />
    </button>
  );
}

export default function ServicesTable() {
  const queryClient = useQueryClient();
  const [f, setF] = useState<Record<string, string>>({ search: "", provider: "", category: "", enabled: "" });
  const [page, setPage] = useState(1);
  const set = (k: string, v: string) => {
    setF((x) => ({ ...x, [k]: v }));
    setPage(1);
  };

  const { data, isPending } = useQuery({
    queryKey: ["admin-services", f, page],
    queryFn: () => api<Resp>(`/api/admin/services?${toQuery({ ...f, page })}`),
    placeholderData: (prev) => prev,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin-services"] });

  const bulk = useMutation({
    mutationFn: (enabled: boolean) => api("/api/admin/services", { category: f.category, provider: f.provider || undefined, enabled }, "PATCH"),
    onSuccess: (r: unknown) => {
      toast.success(`Updated ${(r as { modified: number }).modified} services`);
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const columns: Column<S>[] = [
    {
      key: "service",
      header: "Service",
      cell: (s) => (
        <div className="min-w-0">
          <p className="max-w-72 truncate font-medium">{s.name}</p>
          <p className="text-xs text-muted">
            {s.category} · {s.provider}
          </p>
          {!s.supported && (
            <p className="mt-0.5">
              <Badge tone="gray">{s.type}: can&apos;t be sold</Badge>
            </p>
          )}
        </div>
      ),
    },
    { key: "limits", header: "Min / max", hideOnMobile: true, cell: (s) => <span className="text-muted">{s.min.toLocaleString()} - {s.max.toLocaleString()}</span> },
    {
      key: "price",
      header: "Sells at / 1k",
      align: "right",
      cell: (s) => (
        <span className="whitespace-nowrap">
          {s.per1000 === null ? <span className="text-xs text-red-500">No exchange rate</span> : <b>{formatNaira(s.per1000)}</b>} {s.priceOverrideKobo != null && <Badge tone="amber">fixed</Badge>}
        </span>
      ),
    },
    { key: "override", header: "Override (₦)", align: "right", hideOnMobile: true, cell: (s) => <PriceCell key={`${s.id}-${s.priceOverrideKobo}`} s={s} onSaved={refresh} /> },
    { key: "fixed", header: "Fixed markup (₦)", align: "right", hideOnMobile: true, cell: (s) => <FixedMarkupCell key={`${s.id}-${s.fixedMarkupKobo}`} s={s} onSaved={refresh} /> },
    { key: "on", header: "On", align: "center", cell: (s) => <Toggle s={s} onSaved={refresh} /> },
  ];

  return (
    <div>
      <p className="mb-4 text-sm text-muted">
        Switch on the services you want to sell. The automatic price is the panel&apos;s rate × the exchange rate for its currency (Settings → Exchange rates) × markup % + a fixed ₦ markup per 1,000 (set per provider, or here per service to replace the provider&apos;s). The override replaces the whole automatic price with a fixed naira price per 1,000. Sync services from the Service providers page first.
      </p>
      <FilterBar
        values={f}
        onChange={set}
        search={{ key: "search", placeholder: "Search services" }}
        filters={[
          { key: "provider", type: "select", label: "All providers", options: (data?.providers ?? []).map((p) => ({ value: p.id, label: p.name })) },
          { key: "category", type: "select", label: "All categories", width: "w-52", options: (data?.categories ?? []).map((c) => ({ value: c, label: c })) },
          { key: "enabled", type: "select", label: "Any status", options: [{ value: "yes", label: "Enabled" }, { value: "no", label: "Disabled" }] },
        ]}
      />
      {f.category && (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">Whole category:</span>
          <button type="button" onClick={() => bulk.mutate(true)} disabled={bulk.isPending} className={smallBtn}>
            Enable all
          </button>
          <button type="button" onClick={() => bulk.mutate(false)} disabled={bulk.isPending} className={smallBtn}>
            Disable all
          </button>
        </div>
      )}
      <DataTable
        columns={columns}
        rows={data?.items}
        rowKey={(s) => s.id}
        loading={isPending}
        empty="No services yet. Add an SMM provider and sync it."
        page={page}
        totalPages={data?.totalPages ?? 1}
        total={data?.total}
        pageSize={data?.pageSize}
        onPage={setPage}
      />
    </div>
  );
}
