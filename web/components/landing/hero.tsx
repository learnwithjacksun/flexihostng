import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import GetStartedButton from "./get-started-button";
import { WalletCard, GrowthCard, ToastChip } from "./illustrations/cards";
import Float from "./illustrations/float";
import PhoneOtp from "./illustrations/phone-otp";
import { Container, Eyebrow } from "./section";

const points = ["Instant delivery", "Automatic refunds", "Pay in naira"];

export default function Hero() {
  return (
    <section className="relative overflow-hidden bg-mesh text-white">
      <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden />
      <Container className="relative grid items-start gap-14 pb-20 pt-14 sm:pb-24 sm:pt-20 lg:grid-cols-[1.1fr_0.9fr] lg:pb-28 lg:pt-24">
        <div>
          <Eyebrow onDark>
            <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden />
            Numbers · Boosting · Accounts
          </Eyebrow>
          <h1 className="mt-6 text-[40px] font-bold leading-[1.05] tracking-tight text-balance sm:text-5xl lg:text-[60px]">
            The all‑in‑one{" "}
            <span className="bg-gradient-to-r from-[#e4e4f9] via-[#d6b4ff] to-[#b57bff] bg-clip-text text-transparent">digital hub</span>{" "}
            for creators and businesses.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-white/75 text-pretty">
            Get virtual numbers for OTP verification, grow your social media and buy ready-to-use accounts. One naira
            wallet, instant delivery and automatic refunds.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <GetStartedButton className="bg-white text-brand-ink hover:bg-lavender" />
            <Link
              href="#services"
              className="inline-flex items-center rounded-full border border-white/25 px-6 py-3.5 text-sm font-semibold transition hover:bg-white/10"
            >
              Explore services
            </Link>
          </div>
          <ul className="mt-10 flex flex-wrap gap-x-6 gap-y-3 text-sm text-white/75">
            {points.map((p) => (
              <li key={p} className="flex items-center gap-2">
                <HugeiconsIcon icon={CheckmarkCircle02Icon} size={18} className="text-[#c99bff]" />
                {p}
              </li>
            ))}
          </ul>
        </div>

        {/* Phone on the right; from sm up the cards sit in the free space to its left so they never cover it. */}
        <div className="relative mx-auto w-full max-w-[560px]">
          <div className="absolute right-[70px] top-1/2 size-[380px] -translate-y-1/2 translate-x-1/2 rounded-full bg-[#8f00ff]/40 blur-[90px]" aria-hidden />
          <div className="relative flex justify-center sm:justify-end">
            <PhoneOtp />
          </div>
          <Float className="absolute -top-6 left-0 hidden sm:block" delay={0.4}>
            <GrowthCard uid="hero-growth" />
          </Float>
          <Float className="absolute -bottom-8 left-8 hidden sm:block" delay={1.2} distance={8}>
            <WalletCard />
          </Float>
          <Float className="absolute -top-5 right-0 hidden sm:block" delay={2} distance={6} duration={5}>
            <ToastChip>
              <span className="flex size-5 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600">↩</span>
              No code? Refunded automatically
            </ToastChip>
          </Float>
        </div>
      </Container>
    </section>
  );
}
