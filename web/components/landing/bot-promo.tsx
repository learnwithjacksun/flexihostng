import { HugeiconsIcon } from "@hugeicons/react";
import { TelegramIcon, WhatsappIcon } from "@hugeicons/core-free-icons";
import ExtLink from "@/components/ui/ext-link";
import { communityLinks } from "@/lib/site";
import BotChat from "./illustrations/bot-chat";
import Float from "./illustrations/float";
import Reveal from "./reveal";
import { Checklist, Container, Eyebrow } from "./section";

const button =
  "inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 text-sm font-semibold text-brand-ink transition hover:bg-lavender";

export default function BotPromo() {
  // The WhatsApp bot is mentioned only once its link is configured.
  const whatsapp = !!communityLinks.whatsappBot;
  return (
    <section className="py-20 sm:py-28">
      <Container>
        <div className="relative overflow-hidden rounded-[40px] bg-brand-ink px-6 py-14 text-white sm:px-12 lg:px-16">
          <div className="absolute -right-24 -top-24 size-96 rounded-full bg-[#8f00ff]/35 blur-[100px]" aria-hidden />
          <div className="absolute -bottom-32 -left-20 size-96 rounded-full bg-[#6e00b3]/40 blur-[100px]" aria-hidden />
          <div className="relative grid items-center gap-12 lg:grid-cols-2">
            <Reveal>
              <Eyebrow onDark>{whatsapp ? "Telegram & WhatsApp bots" : "Telegram bot"}</Eyebrow>
              <h2 className="mt-4 text-3xl font-bold tracking-tight text-balance sm:text-[44px] sm:leading-[1.1]">
                FlexiHost in your pocket, right inside {whatsapp ? "Telegram and WhatsApp" : "Telegram"}
              </h2>
              <p className="mt-4 text-white/70 sm:text-lg">
                Buy numbers, boost and check your orders from a chat. It uses the same account and wallet as the website.
              </p>
              <div className="mt-7">
                <Checklist
                  onDark
                  items={[
                    "SMS codes sent to your chat the moment they arrive",
                    "Get a message if a number expires and you're refunded",
                    whatsapp ? "Top up and check your balance without leaving the chat" : "Top up and check your balance without leaving Telegram",
                  ]}
                />
              </div>
              <div className="mt-8 flex flex-wrap gap-3">
                <ExtLink href={communityLinks.bot} className={button}>
                  <HugeiconsIcon icon={TelegramIcon} size={18} className="text-sky-500" />
                  Open the Telegram bot
                </ExtLink>
                {whatsapp && (
                  <ExtLink href={communityLinks.whatsappBot} className={button}>
                    <HugeiconsIcon icon={WhatsappIcon} size={18} className="text-green-500" />
                    Chat on WhatsApp
                  </ExtLink>
                )}
              </div>
            </Reveal>
            <Reveal delay={0.1} className="flex justify-center lg:justify-end">
              <Float distance={8} duration={7}>
                <BotChat />
              </Float>
            </Reveal>
          </div>
        </div>
      </Container>
    </section>
  );
}
