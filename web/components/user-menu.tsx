"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ApiIcon,
  ArrowDown01Icon,
  GiftIcon,
  Invoice01Icon,
  Logout01Icon,
  Settings01Icon,
  ShoppingBag01Icon,
  UserShield01Icon,
  Wallet01Icon,
} from "@hugeicons/core-free-icons";
import { formatNaira } from "@/lib/money";
import type { Me } from "@/lib/use-me";

export default function UserMenu({ me }: { me: Me }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const logout = useMutation({
    mutationFn: () => fetch("/api/auth/logout", { method: "POST" }),
    onSuccess: async () => {
      setOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      router.push("/");
      router.refresh();
    },
  });

  const item =
    "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-surface";
  const initial = me.email.charAt(0).toUpperCase();

  return (
    <div ref={ref} className="relative flex items-center gap-2">
      <Link
        href="/wallet"
        className="hidden items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-2 text-sm font-semibold hover:border-muted sm:flex"
      >
        <HugeiconsIcon icon={Wallet01Icon} size={16} />
        {formatNaira(me.balance)}
      </Link>
      <button
        type="button"
        aria-label="Account menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1 rounded-full border border-border py-1 pl-1 pr-2 hover:bg-surface"
      >
        <span className="flex size-8 items-center justify-center rounded-full bg-brand text-sm font-bold text-brand-foreground">
          {initial}
        </span>
        <HugeiconsIcon
          icon={ArrowDown01Icon}
          size={16}
          className={`transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-full z-50 mt-3 w-72 rounded-2xl border border-border bg-background p-2 shadow-xl"
          >
            <div className="px-3 pb-3 pt-2">
              <p className="text-xs text-muted">Signed in as</p>
              <p className="mt-0.5 break-all text-sm font-semibold">{me.email}</p>
              <Link
                href="/wallet"
                onClick={() => setOpen(false)}
                className="mt-3 flex items-center justify-between rounded-xl bg-surface px-3 py-2.5"
              >
                <span className="text-xs text-muted">Wallet balance</span>
                <span className="text-sm font-bold">{formatNaira(me.balance)}</span>
              </Link>
            </div>
            <div className="border-t border-border pt-1">
              <Link href="/wallet" onClick={() => setOpen(false)} className={item}>
                <HugeiconsIcon icon={Wallet01Icon} size={18} />
                Fund wallet
              </Link>
              <Link href="/orders" onClick={() => setOpen(false)} className={item}>
                <HugeiconsIcon icon={ShoppingBag01Icon} size={18} />
                My orders
              </Link>
              <Link href="/transactions" onClick={() => setOpen(false)} className={item}>
                <HugeiconsIcon icon={Invoice01Icon} size={18} />
                Transactions
              </Link>
              <Link href="/referrals" onClick={() => setOpen(false)} className={item}>
                <HugeiconsIcon icon={GiftIcon} size={18} />
                Refer &amp; earn
              </Link>
              <Link href="/settings" onClick={() => setOpen(false)} className={item}>
                <HugeiconsIcon icon={Settings01Icon} size={18} />
                Settings
              </Link>
              <Link href="/developers" onClick={() => setOpen(false)} className={item}>
                <HugeiconsIcon icon={ApiIcon} size={18} />
                Developers &amp; API
              </Link>
              {me.role === "admin" && (
                <Link href="/admin" onClick={() => setOpen(false)} className={item}>
                  <HugeiconsIcon icon={UserShield01Icon} size={18} />
                  Admin Panel
                </Link>
              )}
            </div>
            <div className="mt-1 border-t border-border pt-1">
              <button
                type="button"
                onClick={() => logout.mutate()}
                disabled={logout.isPending}
                className={`${item} text-red-500`}
              >
                <HugeiconsIcon icon={Logout01Icon} size={18} />
                Sign out
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
