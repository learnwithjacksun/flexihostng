import { BrandGlyph } from "@/components/ui/brand-icon";
import { brandByKey, type Brand } from "@/lib/brands";
import { Container } from "./section";

const KEYS = [
  "whatsapp", "telegram", "instagram", "tiktok", "facebook", "x", "youtube", "google", "snapchat",
  "discord", "threads", "gmail", "spotify", "twitch", "uber", "paypal", "signal", "tinder",
];

const brands = KEYS.map(brandByKey).filter((b): b is Brand => !!b);

function Row({ hidden = false }: { hidden?: boolean }) {
  return (
    <ul className="flex shrink-0 gap-3 pr-3" aria-hidden={hidden || undefined}>
      {brands.map((b) => (
        <li key={b.key} className="flex items-center gap-2 rounded-full border border-border bg-background px-4 py-2 text-sm font-medium">
          <BrandGlyph brand={b} size={18} />
          {b.label}
        </li>
      ))}
    </ul>
  );
}

/** "Works with the apps you use": an endless strip of platform logos (paused on hover). */
export default function Platforms() {
  return (
    <section className="border-b border-border bg-surface/60 py-10">
      <Container>
        <p className="text-center text-sm font-medium text-muted">Works with the apps you and your audience already use</p>
      </Container>
      <div className="marquee-mask mt-6 overflow-hidden">
        <div className="animate-marquee flex w-max hover:[animation-play-state:paused]">
          <Row />
          <Row hidden />
        </div>
      </div>
    </section>
  );
}
