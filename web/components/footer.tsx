import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { RobotIcon, TelegramIcon, WhatsappIcon } from "@hugeicons/core-free-icons";
import ExtLink from "@/components/ui/ext-link";
import { communityLinks, pageLinks, site } from "@/lib/site";
import CurrentYear from "./current-year";
import NewsletterForm from "./landing/newsletter-form";
import { Logo } from "./logo";

const heading = "text-xs font-semibold uppercase tracking-wider text-muted";
const linkCls = "text-sm text-foreground/80 transition hover:text-brand";

const serviceLinks = [
  { href: "/numbers", label: "Foreign Numbers" },
  { href: "/boosting", label: "Social media boosting" },
  { href: "/accounts", label: "Social media accounts" },
  { href: "/wallet", label: "Fund wallet" },
];

const developerLinks = [
  { href: "/docs", label: "API documentation" },
  { href: "/developers", label: "API keys & webhooks" },
  { href: "/docs#webhooks", label: "Webhooks" },
];

const legalLinks = [
  { href: "/terms", label: "Terms of Service" },
  { href: "/privacy", label: "Privacy Policy" },
];

export default function Footer() {
  return (
    <footer className="border-t border-border bg-surface/60">
      <div className="mx-auto grid w-full max-w-[1240px] gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[1.3fr_2fr]">
        <div className="max-w-sm">
          <Link href="/" aria-label="FlexiHost home" className="inline-flex">
            <Logo height={16} />
          </Link>
          <p className="mt-4 text-sm text-muted">{site.description}</p>
          <div className="mt-6 flex gap-2">
            {[
              { href: communityLinks.whatsapp, icon: WhatsappIcon, label: "WhatsApp", cls: "text-green-500" },
              { href: communityLinks.telegram, icon: TelegramIcon, label: "Telegram channel", cls: "text-sky-500" },
              { href: communityLinks.bot, icon: RobotIcon, label: "Telegram bot", cls: "text-brand" },
              // Shown only once its link is configured.
              ...(communityLinks.whatsappBot
                ? [{ href: communityLinks.whatsappBot, icon: RobotIcon, label: "WhatsApp bot", cls: "text-green-500" }]
                : []),
            ].map((s) => (
              <ExtLink
                key={s.label}
                href={s.href}
                aria-label={s.label}
                className="flex size-10 items-center justify-center rounded-full border border-border bg-background transition hover:border-brand/40"
              >
                <HugeiconsIcon icon={s.icon} size={18} className={s.cls} />
              </ExtLink>
            ))}
          </div>
          <div className="mt-8">
            <NewsletterForm />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
          <nav aria-label="Services">
            <p className={heading}>Services</p>
            <ul className="mt-4 space-y-3">
              {serviceLinks.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className={linkCls}>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Company">
            <p className={heading}>Company</p>
            <ul className="mt-4 space-y-3">
              {pageLinks.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className={linkCls}>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Developers">
            <p className={heading}>Developers</p>
            <ul className="mt-4 space-y-3">
              {developerLinks.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className={linkCls}>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Legal">
            <p className={heading}>Legal</p>
            <ul className="mt-4 space-y-3">
              {legalLinks.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className={linkCls}>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>

      <div className="border-t border-border">
        <div className="mx-auto flex w-full max-w-[1240px] flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-muted sm:flex-row sm:px-6">
          <p>
            © <CurrentYear /> {site.name}. All rights reserved.
          </p>
          <p>{site.values.join(" • ")}</p>
        </div>
      </div>
    </footer>
  );
}
