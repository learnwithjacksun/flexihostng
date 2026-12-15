import Image from "next/image";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { CredentialsCard, GrowthCard, ToastChip } from "./illustrations/cards";
import Float from "./illustrations/float";
import OrderCardMock from "./illustrations/order-card-mock";
import type { TutorialService } from "@/lib/tutorials";
import Reveal from "./reveal";
import { Checklist, Container, Eyebrow } from "./section";
import WatchTutorialLink from "./watch-tutorial-link";

function Row({
  eyebrow,
  title,
  text,
  points,
  href,
  cta,
  tutorial,
  visual,
  flip = false,
}: {
  eyebrow: string;
  title: string;
  text: string;
  points: string[];
  href: string;
  cta: string;
  tutorial: TutorialService;
  visual: React.ReactNode;
  flip?: boolean;
}) {
  return (
    <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
      <Reveal className={flip ? "lg:order-2" : ""}>
        <Eyebrow>{eyebrow}</Eyebrow>
        <h3 className="mt-4 text-3xl font-bold tracking-tight text-balance sm:text-4xl">{title}</h3>
        <p className="mt-4 text-muted sm:text-lg">{text}</p>
        <div className="mt-7">
          <Checklist items={points} />
        </div>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link
            href={href}
            className="group inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3.5 text-sm font-semibold text-ink-foreground transition hover:opacity-90"
          >
            {cta}
            <HugeiconsIcon icon={ArrowRight01Icon} size={18} className="transition-transform group-hover:translate-x-0.5" />
          </Link>
          <WatchTutorialLink service={tutorial} size="lg" />
        </div>
      </Reveal>
      <Reveal delay={0.1} className={flip ? "lg:order-1" : ""}>
        {visual}
      </Reveal>
    </div>
  );
}

function PhotoVisual({ src, alt, children }: { src: string; alt: string; children: React.ReactNode }) {
  return (
    <div className="relative pb-10 sm:pb-0">
      <div className="relative aspect-[4/3] overflow-hidden rounded-[32px] bg-surface">
        <Image src={src} alt={alt} fill sizes="(min-width: 1024px) 560px, 100vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-brand/25 via-transparent to-transparent" aria-hidden />
      </div>
      {children}
    </div>
  );
}

export default function Spotlights() {
  return (
    <section className="bg-surface/60 py-20 sm:py-28">
      <Container className="space-y-24 sm:space-y-32">
        <Row
          eyebrow="Foreign Numbers"
          title="Verify any app without giving out your own number"
          text="Choose the app and the country, and get a number in seconds. Your OTP code shows up on screen the moment it arrives."
          points={[
            "See the live price and stock before you buy",
            "A live 20-minute timer shows exactly how long your number is valid",
            "No code before the timer ends? You're refunded automatically",
            "Codes are also sent to you in our Telegram bot",
          ]}
          href="/numbers"
          cta="Get a number"
          tutorial="numbers"
          visual={
            <div className="relative flex justify-center overflow-hidden rounded-[32px] bg-lavender px-6 py-14 sm:px-12">
              <div className="absolute -right-16 -top-16 size-64 rounded-full bg-brand/20 blur-3xl" aria-hidden />
              <div className="absolute -bottom-20 -left-10 size-64 rounded-full bg-brand/15 blur-3xl" aria-hidden />
              <div className="relative w-full max-w-sm">
                <OrderCardMock />
                <Float className="absolute -bottom-5 right-2 sm:-right-8" distance={6}>
                  <ToastChip>
                    <span className="flex size-5 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600">✓</span>
                    ₦1,250 refunded to wallet
                  </ToastChip>
                </Float>
              </div>
            </div>
          }
        />

        <Row
          flip
          eyebrow="Social media boosting"
          title="Grow your audience while you focus on content"
          text="Boost followers, likes, views, comments and shares across the platforms that matter to you. Paste a link, choose a quantity and watch the numbers move."
          points={[
            "Instagram, TikTok, X, YouTube, Facebook, Telegram and more",
            "Clear price per 1,000 with minimum and maximum quantities",
            "Follow every order's progress from your dashboard",
            "If an order is only partly delivered, the rest is refunded",
          ]}
          href="/boosting"
          cta="Start boosting"
          tutorial="boosting"
          visual={
            <PhotoVisual src="/landing/boosting-creator.jpg" alt="A creator recording a video with a phone and ring light">
              <Float className="absolute -bottom-2 left-4 sm:-bottom-8 sm:-left-8" distance={8}>
                <GrowthCard uid="spot-growth" />
              </Float>
            </PhotoVisual>
          }
        />

        <Row
          eyebrow="Social media accounts"
          title="Ready-to-use accounts, delivered instantly"
          text="Skip the setup. Buy Instagram, TikTok, X and other accounts and get the login details the moment your order goes through."
          points={[
            "Stock and price shown for every listing",
            "Login details are encrypted and shown only to you",
            "Copy usernames and passwords with one tap",
            "Also available from our Telegram bot",
          ]}
          href="/accounts"
          cta="Browse accounts"
          tutorial="accounts"
          visual={
            <PhotoVisual src="/landing/accounts-phone.jpg" alt="A young professional checking her phone outdoors">
              <Float className="absolute -bottom-2 right-4 sm:-bottom-8 sm:-right-8" distance={8} delay={0.6}>
                <CredentialsCard />
              </Float>
            </PhotoVisual>
          }
        />
      </Container>
    </section>
  );
}
