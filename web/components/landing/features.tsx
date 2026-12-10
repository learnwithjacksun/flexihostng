import { HugeiconsIcon } from "@hugeicons/react";
import {
  FlashIcon,
  MoneyReceive01Icon,
  RefreshIcon,
  SquareLock02Icon,
  TelegramIcon,
  UserCheck01Icon,
} from "@hugeicons/core-free-icons";
import Reveal from "./reveal";
import { Container, SectionHeading } from "./section";

const features = [
  {
    icon: FlashIcon,
    title: "Instant delivery",
    text: "Numbers and accounts arrive in seconds, and boosting orders are sent to our providers straight away.",
  },
  {
    icon: MoneyReceive01Icon,
    title: "Honest, live pricing",
    text: "Prices in naira are checked again on our server when you order, so you always pay the current price.",
  },
  {
    icon: RefreshIcon,
    title: "Automatic refunds",
    text: "If an order can't be delivered, or a number gets no code, the money goes straight back to your wallet.",
  },
  {
    icon: UserCheck01Icon,
    title: "A real team behind it",
    text: "If a provider's answer is unclear, our team reviews the order and refunds you if it didn't go through.",
  },
  {
    icon: SquareLock02Icon,
    title: "Private and secure",
    text: "Passwordless sign-in, and account credentials stored encrypted so only you can see them.",
  },
  {
    icon: TelegramIcon,
    title: "Web and Telegram",
    text: "One account and one wallet on the website and in our Telegram bot. Order wherever you are.",
  },
];

export default function Features() {
  return (
    <section className="py-20 sm:py-28">
      <Container>
        <SectionHeading
          eyebrow="Why FlexiHost"
          title="Built on speed, trust and transparency"
          intro="Inconsistent prices, slow delivery and vendors you can't trust make digital services harder than they should be. We fixed that."
        />
        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f, i) => (
            <Reveal key={f.title} delay={(i % 3) * 0.08}>
              <div className="group h-full rounded-[28px] border border-border bg-background p-7 transition hover:border-brand/40">
                <span className="flex size-12 items-center justify-center rounded-2xl bg-brand/10 text-brand transition group-hover:bg-brand group-hover:text-brand-foreground">
                  <HugeiconsIcon icon={f.icon} size={24} />
                </span>
                <h3 className="mt-5 text-lg font-bold">{f.title}</h3>
                <p className="mt-2 text-sm text-muted">{f.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  );
}
