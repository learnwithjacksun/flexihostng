import { faqs } from "@/lib/faq";
import FaqAccordion from "./faq";
import Reveal from "./reveal";
import { Container, SectionHeading } from "./section";

/** FAQPage structured data; `<` is escaped so answer text can never close the script tag. */
const jsonLd = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
}).replace(/</g, "\\u003c");

export default function FaqSection() {
  return (
    <section id="faq" className="scroll-mt-20 bg-surface/60 py-20 sm:py-28">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <Container className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <SectionHeading
            align="left"
            eyebrow="FAQ"
            title="Questions, answered"
            intro="Everything you need to know about numbers, boosting, accounts, payments and refunds."
          />
        </div>
        <Reveal delay={0.1}>
          <FaqAccordion />
        </Reveal>
      </Container>
    </section>
  );
}
