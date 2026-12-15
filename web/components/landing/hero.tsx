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
        {/* Centred on phones, left-aligned from sm up */}
        <div className="text-center sm:text-left">
          <Eyebrow onDark>
            {/* Live dot: two staggered rings + breathing core (animations in globals.css @theme); static under reduced motion */}
            <span className="relative flex size-2 shrink-0 text-emerald-400" aria-hidden>
              <span className="absolute inset-0 animate-live-ping rounded-full bg-current motion-reduce:hidden" />
              <span className="absolute inset-0 animate-live-ping rounded-full bg-current [animation-delay:1s] motion-reduce:hidden" />
              <span className="relative size-2 animate-live-breathe rounded-full bg-current motion-reduce:animate-none" />
            </span>
            Numbers · Boosting · Accounts
          </Eyebrow>
          <h1 className="mt-6 text-[40px] font-bold leading-[1.05] tracking-tight text-balance sm:text-5xl lg:text-[60px]">
            The all‑in‑one{" "}
            <span className="bg-gradient-to-r from-[#e4e4f9] via-[#d6b4ff] to-[#b57bff] bg-clip-text text-transparent">digital hub</span>{" "}
            for creators and businesses.
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg text-white/75 text-pretty sm:mx-0">
            Get foreign numbers and international numbers for OTP verification, grow your social media and buy ready-to-use accounts. One naira
            wallet, instant delivery and automatic refunds.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3 sm:justify-start">
            <GetStartedButton
              className="bg-white text-brand-ink hover:bg-lavender"
              signedOutLabel="Claim your free gift"
              signedInLabel="Get a foreign number"
            />
            <GetStartedButton
              signedOutLabel="Fund my account"
              signedInLabel="Fund my account"
              signedInHref="/wallet"
              goAfterSignIn
              className="border border-white/25 hover:bg-white/10"
            />
          </div>
          <ul className="mt-10 flex flex-wrap justify-center gap-x-6 gap-y-3 text-sm text-white/75 sm:justify-start">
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
