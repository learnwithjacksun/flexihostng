"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import US from "country-flag-icons/react/3x2/US";
import { BrandTile } from "@/components/ui/brand-icon";
import { brandByKey } from "@/lib/brands";
import { formatClock } from "@/lib/use-countdown";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

const TOTAL = 20 * 60;
const START = 18 * 60 + 42;
const CYCLE = 11; // seconds: waiting for ~4s, then the code arrives

/** Decorative phone: a WhatsApp number counting down, then an SMS code arriving. Loops. */
export default function PhoneOtp() {
  const reduce = usePrefersReducedMotion();
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (reduce) return;
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [reduce]);

  const left = (((START - tick) % TOTAL) + TOTAL) % TOTAL || TOTAL;
  const received = reduce || tick % CYCLE >= 4;
  const whatsapp = brandByKey("whatsapp");

  return (
    // Real-phone proportions (~1:2). The screen is a flex column so the home indicator sits at the bottom.
    <div
      className="relative flex aspect-[1/2.05] w-[264px] shrink-0 flex-col rounded-[46px] border border-white/15 bg-[#0d0e14] p-2.5 shadow-[0_40px_80px_-20px_rgb(0_0_0/0.6)] sm:w-[280px]"
      aria-hidden
    >
      <div className="relative flex flex-1 flex-col overflow-hidden rounded-[38px] bg-gradient-to-b from-[#1a1426] to-[#0b0b10] px-4 pb-2.5 pt-3 text-white">
        {/* Status bar */}
        <div className="flex items-center justify-between px-2 text-[11px] font-semibold text-white/80">
          <span>9:41</span>
          <span className="h-[22px] w-[86px] rounded-full bg-black" />
          <span className="flex items-center gap-1">
            <svg width="16" height="10" viewBox="0 0 16 10" fill="currentColor"><rect x="0" y="6" width="3" height="4" rx="1" /><rect x="4.5" y="4" width="3" height="6" rx="1" /><rect x="9" y="2" width="3" height="8" rx="1" /><rect x="13" y="0" width="3" height="10" rx="1" opacity=".4" /></svg>
            <span className="h-2.5 w-5 rounded-[3px] border border-white/60 p-[1px]"><span className="block h-full w-3/4 rounded-[1px] bg-white/80" /></span>
          </span>
        </div>

        {/* Incoming SMS: drops in over the top of the screen like a system banner */}
        <AnimatePresence>
          {received && (
            <motion.div
              key="sms"
              initial={{ opacity: 0, y: -16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.35 }}
              className="absolute inset-x-2.5 top-10 z-10 rounded-2xl bg-[#2a2436]/90 p-3 shadow-xl ring-1 ring-white/10 backdrop-blur-md"
            >
              <div className="flex items-center gap-2 text-[10px] text-white/60">
                <span className="flex size-4 items-center justify-center rounded-[5px] bg-emerald-500 text-[8px] font-bold text-white">✉</span>
                MESSAGES <span className="ml-auto">now</span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-white/90">
                Your WhatsApp code: <b>482-913</b>. Don&apos;t share this code with others.
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* App bar, as on the FlexiHost order page */}
        <div className="mt-5 flex items-center justify-between px-1 text-[11px]">
          <span className="text-white/60">‹ My orders</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors ${
              received ? "bg-emerald-400/15 text-emerald-300" : "bg-sky-400/15 text-sky-300"
            }`}
          >
            {received ? "completed" : "in progress"}
          </span>
        </div>
        <p className="mt-2.5 truncate px-1 text-[15px] font-semibold leading-tight">WhatsApp number (US)</p>

        {/* Order card */}
        <div className="mt-3 rounded-3xl bg-white p-4 text-[#171717] shadow-lg">
          <div className="flex items-center gap-3">
            <div className="relative">
              <BrandTile brand={whatsapp} size={38} />
              <span className="absolute -bottom-1 -right-1 rounded-[3px] ring-2 ring-white">
                <US style={{ width: 16, height: 11 }} className="block rounded-[2px]" />
              </span>
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-semibold">WhatsApp number</p>
              <p className="text-[11px] text-[#8b8b8b]">United States</p>
            </div>
          </div>

          <p className="mt-4 text-[10px] text-[#8b8b8b]">Your number</p>
          <p className="text-[17px] font-bold tracking-tight">+1 415 555 0132</p>

          <p className="mt-3 text-[10px] text-[#8b8b8b]">SMS code</p>
          <div className="h-9">
            <AnimatePresence mode="wait">
              {received ? (
                <motion.p
                  key="code"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  className="text-[26px] font-bold tracking-[0.2em] text-[#6e00b3]"
                >
                  482913
                </motion.p>
              ) : (
                <motion.p key="wait" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="pt-2 text-[12px] text-[#8b8b8b]">
                  Waiting for the code…
                </motion.p>
              )}
            </AnimatePresence>
          </div>

          <div className="mt-3 flex items-center justify-between text-[10px] text-[#8b8b8b]">
            <span>Number expires in</span>
            <span className="font-mono text-[13px] font-bold tabular-nums text-[#171717]">{formatClock(left * 1000)}</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#ebebeb]">
            <div className="h-full rounded-full bg-[#6e00b3] transition-[width] duration-1000 ease-linear" style={{ width: `${(left / TOTAL) * 100}%` }} />
          </div>
        </div>

        {/* Action under the card: cancel while waiting, confirmation once the code is in */}
        <div className="mt-3 h-8">
          {received ? (
            <p className="flex h-full items-center justify-center gap-1.5 rounded-full bg-emerald-400/10 text-[11px] font-semibold text-emerald-300">
              ✓ Code received
            </p>
          ) : (
            <p className="flex h-full items-center justify-center rounded-full border border-white/15 text-[11px] font-semibold text-white/80">
              Cancel and refund
            </p>
          )}
        </div>

        {/* Order details */}
        <div className="mt-3 space-y-2 rounded-2xl bg-white/[0.06] px-3.5 py-3 text-[10.5px]">
          <div className="flex justify-between">
            <span className="text-white/50">Reference</span>
            <span className="font-mono text-white/80">NMJ2K8F4A1B2</span>
          </div>
          <div className="flex justify-between">
            <span className="text-white/50">Amount</span>
            <span className="font-semibold text-white/80">₦1,250.00</span>
          </div>
        </div>

        <div className="mt-auto flex justify-center pt-3">
          <span className="h-1 w-24 rounded-full bg-white/40" />
        </div>
      </div>
    </div>
  );
}
