import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowUpRight01Icon, RobotIcon, TelegramIcon, WhatsappIcon } from "@hugeicons/core-free-icons";
import ExtLink from "@/components/ui/ext-link";
import { communityLinks } from "@/lib/site";
import ContactForm from "./contact-form";
import Reveal from "./reveal";
import { Container, SectionHeading } from "./section";

const channels = [
  {
    href: communityLinks.whatsapp,
    icon: WhatsappIcon,
    tint: "text-green-500 bg-green-500/10",
    title: "Chat on WhatsApp",
    text: "Fastest for quick questions",
  },
  {
    href: communityLinks.telegram,
    icon: TelegramIcon,
    tint: "text-sky-500 bg-sky-500/10",
    title: "Join our Telegram channel",
    text: "Updates, new services and offers",
  },
  {
    href: communityLinks.bot,
    icon: RobotIcon,
    tint: "text-brand bg-brand/10",
    title: "Use the Telegram bot",
    text: "Order and check codes from a chat",
  },
  // Shown only once its link is configured.
  ...(communityLinks.whatsappBot
    ? [
        {
          href: communityLinks.whatsappBot,
          icon: RobotIcon,
          tint: "text-green-500 bg-green-500/10",
          title: "Use the WhatsApp bot",
          text: "Order and check codes from WhatsApp",
        },
      ]
    : []),
];

export default function Contact() {
  return (
    <section id="contact" className="scroll-mt-20 py-20 sm:py-28">
      <Container className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
        <div>
          <SectionHeading
            align="left"
            eyebrow="Contact us"
            title="We're here to help"
            intro="Questions about an order, a payment or reselling? Send us a message and we'll get back to you by email. If it's about an order, include the order reference from your orders page."
          />
          <Reveal delay={0.1} className="mt-8 space-y-3">
            {channels.map((c) => (
              <ExtLink
                key={c.title}
                href={c.href}
                className="group flex items-center gap-4 rounded-2xl border border-border bg-background p-4 transition hover:border-brand/40"
              >
                <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${c.tint}`}>
                  <HugeiconsIcon icon={c.icon} size={22} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{c.title}</span>
                  <span className="block text-xs text-muted">{c.text}</span>
                </span>
                <HugeiconsIcon icon={ArrowUpRight01Icon} size={18} className="text-muted transition group-hover:text-brand" />
              </ExtLink>
            ))}
          </Reveal>
        </div>
        <Reveal delay={0.1}>
          <ContactForm />
        </Reveal>
      </Container>
    </section>
  );
}
