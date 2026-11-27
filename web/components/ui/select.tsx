"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowDown01Icon, Tick02Icon } from "@hugeicons/core-free-icons";

export type SelectOption = { value: string; label: string; hint?: string; icon?: React.ReactNode; description?: string };

/**
 * Custom select with a chevron-down icon (replaces native <select>).
 * Keyboard: Arrow keys / Home / End move, Enter or Space picks, Esc closes, typing searches
 * when `searchable`. Value "" is a valid option (use it for "All ...").
 */
export default function Select({
  options,
  value,
  onChange,
  placeholder = "Select…",
  searchable,
  disabled,
  size = "md",
  className = "",
  "aria-label": ariaLabel,
}: {
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchable?: boolean;
  disabled?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
  "aria-label"?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const listId = useId();

  const selected = options.find((o) => o.value === value);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options).slice(0, 200);
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  useEffect(() => {
    if (open && searchable) search.current?.focus();
  }, [open, searchable]);

  function show() {
    if (disabled) return;
    setQuery("");
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  }

  function pick(o: SelectOption) {
    onChange(o.value);
    setOpen(false);
    button.current?.focus();
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        show();
      }
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      button.current?.focus();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, shown.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Home") {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActive(shown.length - 1);
    } else if (e.key === "Enter" || (e.key === " " && !searchable)) {
      e.preventDefault();
      if (shown[active]) pick(shown[active]);
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  }

  const pad = size === "sm" ? "px-3.5 py-1.5 text-xs" : size === "lg" ? "px-5 py-3 text-[15px]" : "px-4 py-2 text-sm";

  return (
    <div ref={root} className={`relative min-w-0 ${className}`} onKeyDown={onKeyDown}>
      <button
        ref={button}
        type="button"
        disabled={disabled}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        onClick={() => (open ? setOpen(false) : show())}
        className={`flex w-full items-center justify-between gap-2 rounded-full border border-border bg-surface text-left outline-none transition hover:border-muted focus-visible:border-brand disabled:cursor-not-allowed disabled:opacity-50 ${pad}`}
      >
        <span className={`flex min-w-0 items-center gap-2.5 ${selected && selected.value !== "" ? "" : "text-muted"}`}>
          {selected?.icon && selected.value !== "" && <span className="shrink-0">{selected.icon}</span>}
          <span className="truncate">{selected ? selected.label : placeholder}</span>
        </span>
        <HugeiconsIcon
          icon={ArrowDown01Icon}
          size={size === "sm" ? 14 : 16}
          className={`shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="absolute left-0 z-40 mt-2 w-full min-w-44 overflow-hidden rounded-2xl border border-border bg-background shadow-xl">
          {searchable && (
            <div className="border-b border-border p-2">
              <input
                ref={search}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                placeholder="Search…"
                aria-label="Search options"
                className="w-full rounded-full bg-surface px-3.5 py-2 text-sm outline-none"
              />
            </div>
          )}
          <ul id={listId} role="listbox" className="max-h-64 overflow-auto p-1">
            {shown.length === 0 && <li className="px-4 py-3 text-sm text-muted">No matches</li>}
            {shown.map((o, i) => (
              <li
                key={o.value}
                role="option"
                aria-selected={o.value === value}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(o)}
                className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm ${
                  i === active ? "bg-surface" : ""
                } ${o.value === value ? "font-semibold" : ""}`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  {o.icon && <span className="shrink-0">{o.icon}</span>}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">
                      {o.label}
                      {o.hint && <span className="ml-2 text-xs font-normal text-muted">{o.hint}</span>}
                    </span>
                    {o.description && <span className="block truncate text-xs font-normal text-muted">{o.description}</span>}
                  </span>
                </span>
                {o.value === value && <HugeiconsIcon icon={Tick02Icon} size={14} className="shrink-0" />}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
