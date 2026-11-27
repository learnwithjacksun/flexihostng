"use client";

import { useEffect, useState } from "react";

export function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function SearchInput({
  value,
  onChange,
  placeholder,
  className = "",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <svg viewBox="0 0 24 24" width="16" height="16" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full rounded-full border border-border bg-surface py-2.5 pl-10 pr-9 text-sm outline-none transition focus:border-brand"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute right-3 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full bg-border text-[10px] text-muted hover:text-foreground"
        >
          ✕
        </button>
      )}
    </div>
  );
}

export function Chip({
  active,
  onClick,
  children,
  count,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  count?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition ${
        active ? "border-ink bg-ink text-ink-foreground" : "border-border bg-surface hover:border-muted"
      }`}
    >
      {children}
      {count !== undefined && <span className={`text-[11px] ${active ? "opacity-70" : "text-muted"}`}>{count}</span>}
    </button>
  );
}

export function ChipRow({ children }: { children: React.ReactNode }) {
  return <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">{children}</div>;
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="inline-flex items-center gap-2 text-[13px] font-medium"
    >
      <span className={`relative h-5 w-9 rounded-full transition ${on ? "bg-brand" : "bg-border"}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${on ? "left-[18px]" : "left-0.5"}`} />
      </span>
      {label}
    </button>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-3xl bg-surface ${className}`} />;
}

export function EmptyState({ title, onReset }: { title: string; onReset?: () => void }) {
  return (
    <div className="rounded-3xl border border-dashed border-border px-6 py-14 text-center">
      <p className="font-medium">{title}</p>
      <p className="mt-1 text-sm text-muted">Try a different search or loosen your filters.</p>
      {onReset && (
        <button type="button" onClick={onReset} className="mt-4 rounded-full bg-ink px-5 py-2 text-sm font-semibold text-ink-foreground">
          Clear filters
        </button>
      )}
    </div>
  );
}

export const fieldCls =
  "w-full rounded-full border border-border bg-surface px-4 py-2.5 text-sm outline-none transition focus:border-brand";
