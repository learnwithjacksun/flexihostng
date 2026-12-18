import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowUpRight01Icon, RobotIcon } from "@hugeicons/core-free-icons";
import { CHANNEL_STYLE } from "@/components/channel-icon";
import ExtLink from "@/components/ui/ext-link";
import { getSiteLinks } from "@/lib/site-links";
import ContactForm from "./contact-form";
import Reveal from "./reveal";
import { Container, SectionHeading } from "./section";

export default async function Contact() {
  const links = await getSiteLinks();
  // Support channels set in Admin → Settings, then the bots whose links are set.
  const cards = [
    ...links.channels.map((c) => ({ key: c.id, href: c.href, icon: CHANNEL_STYLE[c.type].icon, tint: CHANNEL_STYLE[c.type].tint, title: c.label, text: c.note })),
    ...(links.bots.telegram
      ? [{ key: "bot-tg", href: links.bots.telegram, icon: RobotIcon, tint: "text-brand bg-brand/10", title: "Use the Telegram bot", text: "Order and check codes from a chat" }]
      : []),
    ...(links.bots.whatsapp
      ? [{ key: "bot-wa", href: links.bots.whatsapp, icon: RobotIcon, tint: "text-green-500 bg-green-500/10", title: "Use the WhatsApp bot", text: "Order and check codes from WhatsApp" }]
      : []),
  ];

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
            {cards.map((c) => (
              <ExtLink
                key={c.key}
                href={c.href}
                className="group flex items-center gap-4 rounded-2xl border border-border bg-background p-4 transition hover:border-brand/40"
              >
                <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${c.tint}`}>
                  <HugeiconsIcon icon={c.icon} size={22} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{c.title}</span>
                  {c.text && <span className="block text-xs text-muted">{c.text}</span>}
                </span>
                <HugeiconsIcon icon={ArrowUpRight01Icon} size={18} className="text-muted transition group-hover:text-brand" />
              </ExtLink>
            ))}
          </Reveal>
        </div>
        <Reveal delay={0.1}>
          <ContactForm channels={links.channels} />
        </Reveal>
      </Container>
    </section>
  );
}
