"use client";

import { useEffect, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Clock01Icon, Copy01Icon } from "@hugeicons/core-free-icons";
import GB from "country-flag-icons/react/3x2/GB";
import { BrandTile } from "@/components/ui/brand-icon";
import { brandByKey } from "@/lib/brands";
import { formatClock } from "@/lib/use-countdown";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

const TOTAL = 20 * 60;

/** Mirrors the real order page: number, waiting state and the live expiry countdown. */
export default function OrderCardMock() {
  const reduce = usePrefersReducedMotion();
  const [left, setLeft] = useState(14 * 60 + 8);

  useEffect(() => {
    if (reduce) return;
    const id = setInterval(() => setLeft((s) => (s <= 1 ? TOTAL : s - 1)), 1000);
    return () => clearInterval(id);
  }, [reduce]);

  return (
    <div className="w-full max-w-sm rounded-3xl border border-border bg-background p-6 text-foreground shadow-[0_30px_60px_-20px_rgb(0_0_0/0.35)]" aria-hidden>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="relative">
            <BrandTile brand={brandByKey("telegram")} size={42} />
            <span className="absolute -bottom-1 -right-1 rounded-[3px] ring-2 ring-background">
              <GB style={{ width: 18, height: 12 }} className="block rounded-[2px]" />
            </span>
          </div>
          <div>
            <p className="text-sm font-semibold">Telegram number</p>
            <p className="text-xs text-muted">United Kingdom</p>
          </div>
        </div>
        <span className="shrink-0 whitespace-nowrap rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-sky-600">in progress</span>
      </div>

      <div className="mt-5 rounded-2xl bg-surface p-4">
        <p className="text-[11px] text-muted">Your number</p>
        <div className="mt-0.5 flex items-center justify-between">
          <span className="text-xl font-bold tracking-tight">+44 7700 900 123</span>
          <span className="flex size-8 items-center justify-center rounded-full border border-border text-muted">
            <HugeiconsIcon icon={Copy01Icon} size={15} />
          </span>
        </div>
        <p className="mt-3 text-[11px] text-muted">SMS code</p>
        <p className="mt-0.5 text-sm text-muted">Waiting for the code… this updates automatically.</p>

        <div className="mt-4 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[11px] text-muted">
            <HugeiconsIcon icon={Clock01Icon} size={13} /> Number expires in
          </span>
          <span className="font-mono text-lg font-bold tabular-nums">{formatClock(left * 1000)}</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border">
          <div className="h-full rounded-full bg-brand transition-[width] duration-1000 ease-linear" style={{ width: `${(left / TOTAL) * 100}%` }} />
        </div>
      </div>
    </div>
  );
}
