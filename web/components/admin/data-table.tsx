"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon, Search01Icon } from "@hugeicons/core-free-icons";
import Select, { type SelectOption } from "@/components/ui/select";

export type Column<T> = {
  key: string;
  header: React.ReactNode;
  cell: (row: T) => React.ReactNode;
  align?: "left" | "right" | "center";
  /** Hide below the `md` breakpoint to keep phone tables readable. */
  hideOnMobile?: boolean;
  className?: string;
};

const alignCls = { left: "text-left", right: "text-right", center: "text-center" } as const;

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading,
  empty = "Nothing to show.",
  onRowClick,
  page,
  totalPages,
  total,
  pageSize,
  onPage,
}: {
  columns: Column<T>[];
  rows: T[] | undefined;
  rowKey: (row: T) => string;
  loading?: boolean;
  empty?: string;
  onRowClick?: (row: T) => void;
  page?: number;
  totalPages?: number;
  total?: number;
  pageSize?: number;
  onPage?: (p: number) => void;
}) {
  const showPager = page !== undefined && totalPages !== undefined && onPage;
  const from = page && pageSize && rows?.length ? (page - 1) * pageSize + 1 : 0;
  const to = page && pageSize && rows?.length ? (page - 1) * pageSize + rows.length : 0;
  const hide = (c: Column<T>) => (c.hideOnMobile ? "hidden md:table-cell" : "");

  return (
    <div className="overflow-hidden rounded-3xl border border-border">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] border-collapse text-sm">
          <thead>
            <tr className="border-b border-border bg-surface text-xs font-semibold uppercase tracking-wide text-muted">
              {columns.map((c) => (
                <th key={c.key} className={`px-4 py-3 ${alignCls[c.align ?? "left"]} ${hide(c)} ${c.className ?? ""}`}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading &&
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="border-b border-border last:border-b-0">
                  {columns.map((c) => (
                    <td key={c.key} className={`px-4 py-3.5 ${hide(c)}`}>
                      <div className="h-4 w-full max-w-32 animate-pulse rounded bg-surface" />
                    </td>
                  ))}
                </tr>
              ))}
            {!loading && rows?.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="px-4 py-12 text-center text-muted">
                  {empty}
                </td>
              </tr>
            )}
            {!loading &&
              rows?.map((row) => (
                <tr
                  key={rowKey(row)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={`border-b border-border last:border-b-0 ${onRowClick ? "cursor-pointer hover:bg-surface" : ""}`}
                >
                  {columns.map((c) => (
                    <td key={c.key} className={`px-4 py-3 align-middle ${alignCls[c.align ?? "left"]} ${hide(c)} ${c.className ?? ""}`}>
                      {c.cell(row)}
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {showPager && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface px-4 py-3 text-xs text-muted">
          <span>
            {total !== undefined && total > 0 && from > 0
              ? `Showing ${from.toLocaleString()}-${to.toLocaleString()} of ${total.toLocaleString()}`
              : `Page ${page} of ${totalPages}`}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onPage(page - 1)}
              className="rounded-full border border-border bg-background px-3.5 py-1.5 font-semibold disabled:opacity-40"
            >
              Previous
            </button>
            <span>
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => onPage(page + 1)}
              className="rounded-full border border-border bg-background px-3.5 py-1.5 font-semibold disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- Filters ---------- */

export type FilterDef =
  | { key: string; type: "select"; label: string; options: SelectOption[]; width?: string }
  | { key: string; type: "date"; label: string };

export function FilterBar({
  values,
  onChange,
  filters,
  search,
}: {
  values: Record<string, string>;
  onChange: (key: string, value: string) => void;
  filters: FilterDef[];
  search?: { key: string; placeholder: string };
}) {
  const active = Object.entries(values).filter(([, v]) => v !== "").length;

  return (
    <div className="mb-4 flex flex-wrap items-center gap-3">
      {search && (
        <div className="relative min-w-0 flex-1 basis-56">
          <HugeiconsIcon icon={Search01Icon} size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input
            value={values[search.key] ?? ""}
            onChange={(e) => onChange(search.key, e.target.value)}
            placeholder={search.placeholder}
            aria-label={search.placeholder}
            className="w-full rounded-full border border-border bg-surface py-2 pl-10 pr-4 text-sm outline-none focus:border-brand"
          />
        </div>
      )}
      {filters.map((f) =>
        f.type === "select" ? (
          <Select
            key={f.key}
            aria-label={f.label}
            value={values[f.key] ?? ""}
            onChange={(v) => onChange(f.key, v)}
            options={[{ value: "", label: f.label }, ...f.options.filter((o) => o.value !== "")]}
            className={f.width ?? "w-40"}
          />
        ) : (
          <label key={f.key} className="flex items-center gap-2 text-xs text-muted">
            {f.label}
            <input
              type="date"
              value={values[f.key] ?? ""}
              onChange={(e) => onChange(f.key, e.target.value)}
              className="rounded-full border border-border bg-surface px-3.5 py-2 text-sm text-foreground outline-none focus:border-brand"
            />
          </label>
        ),
      )}
      {active > 0 && (
        <button
          type="button"
          onClick={() => Object.keys(values).forEach((k) => values[k] !== "" && onChange(k, ""))}
          className="flex items-center gap-1 rounded-full border border-border px-3.5 py-2 text-xs font-semibold hover:bg-surface"
        >
          <HugeiconsIcon icon={Cancel01Icon} size={12} />
          Clear filters
        </button>
      )}
    </div>
  );
}

/** Small state hook-free helper: build a query string from a filter object. */
export function toQuery(values: Record<string, string | number | undefined>) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(values)) if (v !== undefined && v !== "") qs.set(k, String(v));
  return qs.toString();
}
