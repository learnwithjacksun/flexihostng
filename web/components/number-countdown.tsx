"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { Clock01Icon, Loading03Icon } from "@hugeicons/core-free-icons";
import { NUMBER_TTL_MS } from "@/lib/numbers";
import { formatClock, useCountdown } from "@/lib/use-countdown";

function tone(msLeft: number) {
  if (msLeft <= 60_000) return { text: "text-red-500", bar: "bg-red-500" };
  if (msLeft <= 5 * 60_000) return { text: "text-amber-600 dark:text-amber-400", bar: "bg-amber-500" };
  return { text: "text-foreground", bar: "bg-brand" };
}

/** Live "expires in mm:ss" panel with a draining progress bar, for an active number rental. */
export default function NumberCountdown({
  expiresAt,
  totalMs = NUMBER_TTL_MS,
  onExpire,
}: {
  expiresAt: string;
  totalMs?: number;
  onExpire?: () => void;
}) {
  const { msLeft, expired } = useCountdown(expiresAt, onExpire);

  if (expired) {
    return (
      <div role="status" className="mt-5 flex items-start gap-2.5 rounded-2xl bg-amber-500/10 p-4 text-sm text-amber-700 dark:text-amber-400">
        <HugeiconsIcon icon={Loading03Icon} size={18} className="mt-0.5 shrink-0 animate-spin" />
        <span>Time&apos;s up. No code arrived, so we&apos;re cancelling this number and refunding your wallet…</span>
      </div>
    );
  }

  const left = msLeft ?? totalMs;
  const pct = Math.max(0, Math.min(100, (left / totalMs) * 100));
  const t = tone(left);

  return (
    <div className="mt-5">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-1.5 text-xs text-muted">
          <HugeiconsIcon icon={Clock01Icon} size={14} />
          Number expires in
        </span>
        <span
          className={`font-mono text-lg font-bold tabular-nums ${t.text}`}
          aria-live={left <= 60_000 ? "polite" : "off"}
        >
          {msLeft === null ? "--:--" : formatClock(left)}
        </span>
      </div>
      <div
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-border"
        role="progressbar"
        aria-label="Time left on this number"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
      >
        <div className={`h-full rounded-full transition-[width] duration-1000 ease-linear ${t.bar}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-xs text-muted">
        Use the number before the timer runs out. If no code arrives in time, you&apos;re refunded automatically.
      </p>
    </div>
  );
}

/** Compact "mm:ss left" label for lists. */
export function CountdownBadge({ expiresAt }: { expiresAt: string }) {
  const { msLeft, expired } = useCountdown(expiresAt);
  if (msLeft === null) return null;
  const t = tone(msLeft);
  return (
    <span className={`inline-flex items-center gap-1 font-mono text-[11px] font-semibold tabular-nums ${expired ? "text-muted" : t.text}`}>
      <HugeiconsIcon icon={Clock01Icon} size={12} />
      {expired ? "expired" : `${formatClock(msLeft)} left`}
    </span>
  );
}
