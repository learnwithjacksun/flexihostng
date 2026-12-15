import Image from "next/image";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight01Icon, RocketIcon, SmartPhone01Icon, UserMultiple02Icon } from "@hugeicons/core-free-icons";
import TutorialsButton from "@/components/tutorials/tutorials-button";
import type { TutorialService } from "@/lib/tutorials";
import Reveal from "./reveal";
import { Checklist, Container, SectionHeading } from "./section";

const services: {
  href: string;
  image: string;
  icon: typeof SmartPhone01Icon;
  title: string;
  text: string;
  points: string[];
  cta: string;
  tutorial: TutorialService;
  howTo: string;
}[] = [
  {
    href: "/numbers",
    image: "/services/numbers.jpg",
    icon: SmartPhone01Icon,
    title: "Foreign Numbers",
    text: "Receive SMS and OTP codes to verify WhatsApp, Telegram, Google and many other apps, without using your own number.",
    points: ["Numbers from many countries", "Code appears on screen automatically", "Refunded if no code arrives"],
    cta: "Get a number",
    tutorial: "numbers",
    howTo: "How to get a number",
  },
  {
    href: "/boosting",
    image: "/services/boosting.jpg",
    icon: RocketIcon,
    title: "Social media boosting",
    text: "Grow followers, likes, views, comments and shares on the platforms where your audience spends its time.",
    points: ["Instagram, TikTok, X, YouTube and more", "Paste your link and track progress", "Undelivered quantity refunded"],
    cta: "Start boosting",
    tutorial: "boosting",
    howTo: "How to boost",
  },
  {
    href: "/accounts",
    image: "/services/accounts.jpg",
    icon: UserMultiple02Icon,
    title: "Social media accounts",
    text: "Ready-to-use Instagram, TikTok, X and other accounts, delivered to you right after purchase.",
    points: ["Delivered instantly", "Encrypted login details", "Copy details with one tap"],
    cta: "Browse accounts",
    tutorial: "accounts",
    howTo: "How to buy accounts",
  },
];

export default function Services() {
  return (
    <section id="services" className="scroll-mt-20 py-20 sm:py-28">
      <Container>
        <SectionHeading
          eyebrow="Our services"
          title="Everything you need to grow online, in one place"
          intro="No more juggling unreliable vendors. FlexiHost brings the digital products creators and businesses use every day together, with clear prices and instant delivery."
        />
        <div className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {services.map((s, i) => (
            <Reveal key={s.href} delay={i * 0.08}>
              {/* Not one big <Link>: the "How to" button can't live inside a link. The CTA link stretches over the card instead. */}
              <div
                className="group relative flex h-full flex-col overflow-hidden rounded-[28px] border border-border bg-background transition hover:-translate-y-1 hover:shadow-xl hover:shadow-brand/10"
              >
                <div className="relative aspect-[16/10] overflow-hidden bg-surface">
                  <Image
                    src={s.image}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 400px, (min-width: 768px) 50vw, 100vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <span className="absolute left-4 top-4 flex size-11 items-center justify-center rounded-2xl bg-background/90 text-brand shadow backdrop-blur">
                    <HugeiconsIcon icon={s.icon} size={22} />
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <h3 className="text-xl font-bold tracking-tight">{s.title}</h3>
                  <p className="mt-2 text-sm text-muted">{s.text}</p>
                  <div className="mt-5 flex-1">
                    <Checklist items={s.points} />
                  </div>
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                    <Link
                      href={s.href}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand after:absolute after:inset-0 after:content-['']"
                    >
                      {s.cta}
                      <HugeiconsIcon icon={ArrowRight01Icon} size={16} className="transition-transform group-hover:translate-x-1" />
                    </Link>
                    <TutorialsButton service={s.tutorial} label={s.howTo} className="relative z-10 !px-3 !py-1.5 !text-xs" />
                  </div>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  );
}
