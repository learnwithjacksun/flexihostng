import { HugeiconsIcon } from "@hugeicons/react";
import { Copy01Icon, EyeIcon, SquareLock02Icon, Wallet01Icon } from "@hugeicons/core-free-icons";
import { BrandTile } from "@/components/ui/brand-icon";
import { brandByKey } from "@/lib/brands";

const card = "rounded-2xl border border-border bg-background/95 p-4 text-foreground shadow-[0_20px_50px_-12px_rgb(0_0_0/0.35)] backdrop-blur";

/** "Instagram followers +12.4k" with a rising sparkline. */
export function GrowthCard({ className = "", uid = "growth" }: { className?: string; /** Unique per page, for the SVG gradient id. */ uid?: string }) {
  return (
    <div className={`${card} w-60 ${className}`} aria-hidden>
      <div className="flex items-center gap-2.5">
        <BrandTile brand={brandByKey("instagram")} size={32} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold">Instagram followers</p>
          <p className="text-[11px] text-muted">Last 7 days</p>
        </div>
        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">+12.4k</span>
      </div>
      <svg viewBox="0 0 200 64" className="mt-3 h-16 w-full" preserveAspectRatio="none">
        <defs>
          <linearGradient id={`${uid}-fill`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.35" />
            <stop offset="100%" stopColor="var(--brand)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M0 56 C20 54 30 50 45 48 S70 44 85 38 S110 36 125 26 S160 18 175 10 S195 6 200 4 L200 64 L0 64 Z" fill={`url(#${uid}-fill)`} />
        <path d="M0 56 C20 54 30 50 45 48 S70 44 85 38 S110 36 125 26 S160 18 175 10 S195 6 200 4" fill="none" stroke="var(--brand)" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="200" cy="4" r="3.5" fill="var(--brand)" />
      </svg>
      <div className="mt-2 flex justify-between text-[10px] text-muted">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
    </div>
  );
}

/** Wallet balance with a couple of recent transactions. */
export function WalletCard({ className = "" }: { className?: string }) {
  return (
    <div className={`${card} w-56 ${className}`} aria-hidden>
      <div className="flex items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-xl bg-brand/10 text-brand">
          <HugeiconsIcon icon={Wallet01Icon} size={17} />
        </span>
        <p className="text-xs text-muted">Wallet balance</p>
      </div>
      <p className="mt-2 text-2xl font-bold tracking-tight">₦25,000.00</p>
      <div className="mt-3 space-y-1.5 border-t border-border pt-3 text-[11px]">
        <div className="flex justify-between">
          <span className="text-muted">Wallet top-up</span>
          <span className="font-semibold text-emerald-600 dark:text-emerald-400">+₦10,000</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted">Refund: Telegram number</span>
          <span className="font-semibold text-emerald-600 dark:text-emerald-400">+₦1,250</span>
        </div>
      </div>
    </div>
  );
}

/** A delivered account with masked, copyable login details. */
export function CredentialsCard({ className = "" }: { className?: string }) {
  return (
    <div className={`${card} w-64 ${className}`} aria-hidden>
      <div className="flex items-center gap-2.5">
        <BrandTile brand={brandByKey("tiktok")} size={32} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold">TikTok account</p>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400">Delivered just now</p>
        </div>
      </div>
      <div className="mt-3 space-y-2">
        {[
          { label: "Username", value: "creatorhub.ng", icon: Copy01Icon },
          { label: "Password", value: "••••••••••", icon: EyeIcon },
        ].map((row) => (
          <div key={row.label} className="flex items-center justify-between rounded-xl bg-surface px-3 py-2">
            <div>
              <p className="text-[10px] text-muted">{row.label}</p>
              <p className="font-mono text-xs">{row.value}</p>
            </div>
            <HugeiconsIcon icon={row.icon} size={15} className="text-muted" />
          </div>
        ))}
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-[10px] text-muted">
        <HugeiconsIcon icon={SquareLock02Icon} size={12} /> Encrypted. Only visible to you.
      </p>
    </div>
  );
}

/** Small pill toast, e.g. "Refunded automatically". */
export function ToastChip({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground shadow-lg ${className}`}
      aria-hidden
    >
      {children}
    </div>
  );
}
