"use client";

import { Suspense, useEffect, useState } from "react";
import { Logo } from "../logo";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Activity01Icon,
  ApiIcon,
  ArrowLeft01Icon,
  CreditCardIcon,
  DashboardSquare01Icon,
  Invoice01Icon,
  Layers01Icon,
  Menu02Icon,
  PlayCircleIcon,
  Settings01Icon,
  ShoppingBag01Icon,
  UserMultiple02Icon,
} from "@hugeicons/core-free-icons";
import Breadcrumbs from "@/components/breadcrumbs";
import RequireAuth from "@/components/require-auth";
import UnlockGate from "@/components/admin/unlock-gate";
import { useMe } from "@/lib/use-me";

const nav = [
  { href: "/admin", label: "Overview", icon: DashboardSquare01Icon },
  { href: "/admin/users", label: "Users", icon: UserMultiple02Icon },
  { href: "/admin/transactions", label: "Transactions", icon: Invoice01Icon },
  { href: "/admin/orders", label: "Orders", icon: ShoppingBag01Icon },
  { href: "/admin/payment-providers", label: "Payment providers", icon: CreditCardIcon },
  { href: "/admin/service-providers", label: "Service providers", icon: ApiIcon },
  { href: "/admin/smm-services", label: "SMM services", icon: Layers01Icon },
  { href: "/admin/tutorials", label: "Tutorials", icon: PlayCircleIcon },
  { href: "/admin/activity", label: "Activity log", icon: Activity01Icon },
  { href: "/admin/settings", label: "Settings", icon: Settings01Icon },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="space-y-1">
      {nav.map((n) => {
        const active = n.href === "/admin" ? pathname === "/admin" : pathname.startsWith(n.href);
        return (
          <Link
            key={n.href}
            href={n.href}
            onClick={onNavigate}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              active ? "bg-ink text-ink-foreground" : "hover:bg-surface"
            }`}
          >
            <HugeiconsIcon icon={n.icon} size={18} />
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const [drawer, setDrawer] = useState(false);
  const pathname = usePathname();
  const { data: me } = useMe();

  // Close the drawer whenever the route changes.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDrawer(false);
  }, [pathname]);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 flex h-[60px] items-center justify-between border-b border-border bg-background/90 px-4 backdrop-blur sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Open admin menu"
            onClick={() => setDrawer(true)}
            className="flex size-9 items-center justify-center rounded-full hover:bg-surface lg:hidden"
          >
            <HugeiconsIcon icon={Menu02Icon} size={20} />
          </button>
          <Link href="/admin" className="flex items-center gap-2 text-lg font-bold tracking-tight">
            <Logo height={20} />
            <span className="rounded-md bg-brand/20 px-1.5 py-0.5 text-[11px] font-semibold">Admin</span>
          </Link>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden max-w-48 truncate text-sm text-muted sm:block">{me?.email}</span>
          <Link
            href="/"
            className="flex items-center gap-1 rounded-full border border-border px-4 py-2 text-sm font-medium hover:bg-surface"
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} size={16} />
            <span className="sm:hidden">Back</span><span className="hidden sm:inline">Back to site</span>
          </Link>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1400px]">
        <aside className="sticky top-[60px] hidden h-[calc(100vh-60px)] w-60 shrink-0 overflow-y-auto border-r border-border p-4 lg:block">
          <NavLinks />
        </aside>

        <AnimatePresence>
          {drawer && (
            <motion.div
              className="fixed inset-0 z-50 bg-black/50 lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onMouseDown={(e) => e.target === e.currentTarget && setDrawer(false)}
            >
              <motion.aside
                className="h-full w-72 max-w-[85%] overflow-y-auto bg-background p-4"
                initial={{ x: -280 }}
                animate={{ x: 0 }}
                exit={{ x: -280 }}
                transition={{ duration: 0.2 }}
              >
                <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wide text-muted">Admin</p>
                <NavLinks onNavigate={() => setDrawer(false)} />
              </motion.aside>
            </motion.div>
          )}
        </AnimatePresence>

        <main className="min-w-0 flex-1 px-4 pb-16 pt-6 sm:px-8">
          <Breadcrumbs />
          {children}
        </main>
      </div>
    </div>
  );
}

export default function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={null}>
      <RequireAuth>
        {(me) =>
          me.role !== "admin" ? (
            <p className="py-24 text-center text-muted">You don&apos;t have access to this page.</p>
          ) : (
            <UnlockGate>
              <Shell>{children}</Shell>
            </UnlockGate>
          )
        }
      </RequireAuth>
    </Suspense>
  );
}
