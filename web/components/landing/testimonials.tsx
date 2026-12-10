import Image from "next/image";
import { HugeiconsIcon } from "@hugeicons/react";
import { QuoteDownIcon } from "@hugeicons/core-free-icons";
import { testimonials } from "@/lib/testimonials";
import Reveal from "./reveal";
import { Container, SectionHeading } from "./section";

/** Hidden until real quotes are added to lib/testimonials.ts. */
export default function Testimonials() {
  if (testimonials.length === 0) return null;
  return (
    <section className="py-20 sm:py-28">
      <Container>
        <SectionHeading eyebrow="Customers" title="What our customers say" />
        <div className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {testimonials.map((t, i) => (
            <Reveal key={`${t.name}-${i}`} delay={(i % 3) * 0.08}>
              <figure className="flex h-full flex-col rounded-[28px] border border-border bg-background p-7">
                <HugeiconsIcon icon={QuoteDownIcon} size={28} className="text-brand" />
                <blockquote className="mt-4 flex-1 text-[15px] leading-relaxed">{t.quote}</blockquote>
                <figcaption className="mt-6 flex items-center gap-3">
                  {t.avatar ? (
                    <Image src={t.avatar} alt="" width={40} height={40} className="size-10 rounded-full object-cover" />
                  ) : (
                    <span className="flex size-10 items-center justify-center rounded-full bg-brand/10 text-sm font-bold text-brand">
                      {t.name.charAt(0)}
                    </span>
                  )}
                  <span>
                    <span className="block text-sm font-semibold">{t.name}</span>
                    {t.role && <span className="block text-xs text-muted">{t.role}</span>}
                  </span>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  );
}
