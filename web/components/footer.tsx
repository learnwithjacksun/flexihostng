import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { RobotIcon } from "@hugeicons/core-free-icons";
import ChannelIcon from "@/components/channel-icon";
import ExtLink from "@/components/ui/ext-link";
import type { SiteLinks } from "@/lib/channels";
import { pageLinks, site } from "@/lib/site";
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

const iconBtn =
  "flex size-10 items-center justify-center rounded-full border border-border bg-background transition hover:border-brand/40";

export default function Footer({ links }: { links: SiteLinks }) {
  return (
    <footer className="border-t border-border bg-surface/60">
      <div className="mx-auto grid w-full max-w-[1240px] gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[1.3fr_2fr]">
        <div className="max-w-sm">
          <Link href="/" aria-label="FlexiHost home" className="inline-flex">
            <Logo height={16} />
          </Link>
          <p className="mt-4 text-sm text-muted">{site.description}</p>
          <div className="mt-6 flex flex-wrap gap-2">
            {links.channels.map((c) => (
              <ExtLink key={c.id} href={c.href} aria-label={c.label} title={c.label} className={iconBtn}>
                <ChannelIcon type={c.type} size={18} />
              </ExtLink>
            ))}
            {links.bots.telegram && (
              <ExtLink href={links.bots.telegram} aria-label="Telegram bot" title="Telegram bot" className={iconBtn}>
                <HugeiconsIcon icon={RobotIcon} size={18} className="text-brand" />
              </ExtLink>
            )}
            {links.bots.whatsapp && (
              <ExtLink href={links.bots.whatsapp} aria-label="WhatsApp bot" title="WhatsApp bot" className={iconBtn}>
                <HugeiconsIcon icon={RobotIcon} size={18} className="text-green-500" />
              </ExtLink>
            )}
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
