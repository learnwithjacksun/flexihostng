"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, animate, motion } from "framer-motion";
import { useQueryClient } from "@tanstack/react-query";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon, GiftIcon } from "@hugeicons/core-free-icons";
import { startCelebration } from "@/lib/confetti";
import { useAuthStore } from "@/lib/auth-store";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

/** Shown once, right after a brand-new account is created: the bonus counts up under a confetti + fireworks show. */
export default function SignupBonusModal() {
  const bonusKobo = useAuthStore((s) => s.bonusKobo);
  const authOpen = useAuthStore((s) => s.open);
  const clearBonus = useAuthStore((s) => s.clearBonus);
  const queryClient = useQueryClient();
  const router = useRouter();
  const reduced = usePrefersReducedMotion();
  const show = bonusKobo > 0 && !authOpen; // wait for the phone step to finish first
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const amountRef = useRef<HTMLSpanElement>(null);
  const naira = bonusKobo / 100;

  useEffect(() => {
    if (!show) return;
    queryClient.invalidateQueries({ queryKey: ["me"] });
    queryClient.invalidateQueries({ queryKey: ["transactions"] });
  }, [show, queryClient]);

  // Confetti + fireworks, and the amount counting up from 0.
  useEffect(() => {
    if (!show) return;
    const fmt = (n: number) => Math.round(n).toLocaleString("en-NG");
    const el = amountRef.current;
    if (reduced) {
      if (el) el.textContent = fmt(naira);
      return;
    }
    const counter = animate(0, naira, {
      duration: 1.8,
      delay: 0.45,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => {
        if (el) el.textContent = fmt(v);
      },
    });
    const stop = canvasRef.current ? startCelebration(canvasRef.current) : () => {};
    return () => {
      counter.stop();
      stop();
    };
  }, [show, naira, reduced]);

  useEffect(() => {
    if (!show) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && clearBonus();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [show, clearBonus]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && clearBonus()}
        >
          {/* Radiating glow behind the card */}
          {!reduced && (
            <motion.div
              aria-hidden
              className="pointer-events-none absolute size-[640px] max-w-[140vw] rounded-full bg-[conic-gradient(from_0deg,#a35cf0,#ffd54a,#f472b6,#60a5fa,#a35cf0)] opacity-30 blur-[90px]"
              animate={{ rotate: 360, scale: [1, 1.12, 1] }}
              transition={{ rotate: { duration: 14, repeat: Infinity, ease: "linear" }, scale: { duration: 3, repeat: Infinity } }}
            />
          )}
          <canvas ref={canvasRef} aria-hidden className="pointer-events-none fixed inset-0 z-[71]" />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Sign-up bonus"
            className="relative z-[72] w-full max-w-md overflow-hidden rounded-[32px] border border-black/5 bg-white p-8 text-center text-brand-ink shadow-2xl shadow-brand/40"
            initial={{ opacity: 0, scale: 0.4, y: 60, rotate: reduced ? 0 : -6 }}
            animate={{ opacity: 1, scale: 1, y: 0, rotate: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            transition={{ type: "spring", stiffness: 220, damping: 16 }}
          >
            <button
              type="button"
              onClick={clearBonus}
              aria-label="Close"
              className="absolute right-4 top-4 flex size-8 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
            >
              <HugeiconsIcon icon={Cancel01Icon} size={18} />
            </button>

            <motion.div
              className="mx-auto flex size-20 items-center justify-center rounded-full bg-brand/10 ring-8 ring-brand/5"
              animate={reduced ? undefined : { rotate: [0, -12, 12, -8, 8, 0], scale: [1, 1.12, 1] }}
              transition={{ duration: 1.2, delay: 0.3, repeat: reduced ? 0 : 2, repeatDelay: 1 }}
            >
              <HugeiconsIcon icon={GiftIcon} size={40} className="text-brand" />
            </motion.div>

            <motion.p
              className="mt-6 text-sm font-semibold uppercase tracking-[0.2em] text-brand"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
            >
              Welcome to FlexiHost
            </motion.p>
            <motion.h2
              className="mt-2 text-3xl font-bold tracking-tight"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35 }}
            >
              You just got a sign-up bonus!
            </motion.h2>

            <motion.p
              className="mt-5 bg-gradient-to-b from-[#a35cf0] to-[#6e00b3] bg-clip-text text-6xl font-extrabold tabular-nums tracking-tight text-transparent"
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: "spring", stiffness: 200, damping: 12, delay: 0.4 }}
            >
              ₦<span ref={amountRef}>0</span>
            </motion.p>

            <motion.p
              className="mt-4 text-neutral-600"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.9 }}
            >
              It&apos;s already in your wallet. Use it on numbers, boosts or accounts.
            </motion.p>

            <motion.button
              type="button"
              onClick={() => {
                clearBonus();
                router.push("/numbers");
              }}
              className="mt-7 w-full rounded-full bg-brand-ink py-3.5 text-sm font-semibold text-white transition hover:bg-brand"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.1 }}
            >
              Start exploring
            </motion.button>
            <button type="button" onClick={clearBonus} className="mt-3 text-sm text-neutral-500 hover:text-neutral-800">
              Maybe later
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
