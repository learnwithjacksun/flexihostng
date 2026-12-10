import { HugeiconsIcon } from "@hugeicons/react";
import { FlashIcon, Mail01Icon, Wallet01Icon } from "@hugeicons/core-free-icons";
import GetStartedButton from "./get-started-button";
import Reveal from "./reveal";
import { Container, SectionHeading } from "./section";

const steps = [
  {
    icon: Mail01Icon,
    title: "Sign in with your email",
    text: "Enter your email and the 5-digit code we send you. No passwords to remember, and new accounts are created automatically.",
  },
  {
    icon: Wallet01Icon,
    title: "Fund your wallet",
    text: "Top up in naira by card or bank transfer through our secure payment partners. Your balance is ready as soon as the payment is confirmed.",
  },
  {
    icon: FlashIcon,
    title: "Order and receive instantly",
    text: "Get numbers, boosts and accounts in a few taps. Every order is tracked, and anything that can't be delivered is refunded to your wallet.",
  },
];

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-20 bg-surface/60 py-20 sm:py-28">
      <Container>
        <SectionHeading eyebrow="How it works" title="Up and running in three steps" intro="From sign-up to your first order in a couple of minutes." />
        <div className="relative mt-14">
          <div className="absolute left-[16%] right-[16%] top-[52px] hidden border-t-2 border-dashed border-brand/25 md:block" aria-hidden />
          <ol className="relative grid gap-6 md:grid-cols-3">
            {steps.map((s, i) => (
              <li key={s.title}>
                <Reveal delay={i * 0.1} className="h-full">
                  <div className="h-full rounded-[28px] border border-border bg-background p-7 text-center">
                    <span className="relative mx-auto flex size-[52px] items-center justify-center rounded-2xl bg-brand text-brand-foreground shadow-lg shadow-brand/30">
                      <HugeiconsIcon icon={s.icon} size={24} />
                      <span className="absolute -right-2 -top-2 flex size-6 items-center justify-center rounded-full border-2 border-background bg-ink text-[11px] font-bold text-ink-foreground">
                        {i + 1}
                      </span>
                    </span>
                    <h3 className="mt-6 text-lg font-bold">{s.title}</h3>
                    <p className="mt-2 text-sm text-muted">{s.text}</p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
        <div className="mt-12 flex justify-center">
          <GetStartedButton className="bg-ink text-ink-foreground hover:opacity-90" signedOutLabel="Create your free account" />
        </div>
      </Container>
    </section>
  );
}
