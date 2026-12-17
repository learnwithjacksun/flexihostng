"use client";

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-sm text-muted">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-3xl border border-border bg-surface p-5 ${className}`}>{children}</div>;
}

export function Pager({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (p: number) => void }) {
  if (totalPages <= 1) return null;
  const btn = "rounded-full border border-border px-4 py-2 text-sm disabled:opacity-40";
  return (
    <div className="mt-4 flex items-center justify-between">
      <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)} className={btn}>
        Previous
      </button>
      <span className="text-sm text-muted">
        Page {page} of {totalPages}
      </span>
      <button type="button" disabled={page >= totalPages} onClick={() => onChange(page + 1)} className={btn}>
        Next
      </button>
    </div>
  );
}

export const inputCls =
  "rounded-full border border-border bg-surface px-4 py-2 text-sm outline-none focus:border-brand";

export const smallBtn = "rounded-full border border-border px-3.5 py-1.5 text-xs font-semibold hover:bg-surface disabled:opacity-50";

export const when = (d: string | Date) =>
  new Date(d).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" });

const badgeTones = {
  green: "bg-green-500/15 text-green-600",
  amber: "bg-amber-500/15 text-amber-600",
  red: "bg-red-500/15 text-red-500",
  blue: "bg-sky-500/15 text-sky-600",
  gray: "bg-zinc-500/15 text-zinc-500",
  brand: "bg-brand/25 text-foreground",
} as const;

export function Badge({ tone = "gray", children }: { tone?: keyof typeof badgeTones; children: React.ReactNode }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badgeTones[tone]}`}>
      {children}
    </span>
  );
}

export const txTone = { success: "green", pending: "amber", failed: "red" } as const;

export const txLabel: Record<string, string> = {
  topup: "Top-up",
  purchase: "Purchase",
  refund: "Refund",
  admin_credit: "Admin credit",
  admin_debit: "Admin debit",
  bonus: "Bonus",
  referral: "Referral reward",
};

/** Debits reduce the user's balance (shown with a minus sign). */
export const isDebit = (type: string) => type === "purchase" || type === "admin_debit";
