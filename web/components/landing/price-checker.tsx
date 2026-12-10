import PriceCheckerLazy from "./price-checker-lazy";
import Reveal from "./reveal";
import { Checklist, Container, SectionHeading } from "./section";

export default function PriceChecker() {
  return (
    <section id="prices" className="scroll-mt-20 py-20 sm:py-28">
      <Container className="grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-20">
        <div className="min-w-0">
          <SectionHeading
            align="left"
            eyebrow="Live prices"
            title="Check a number's price in seconds"
            intro="Pick the app you want to verify and a country. You'll see today's price and how many numbers are in stock, no sign-in needed."
          />
          <Reveal delay={0.1} className="mt-8">
            <Checklist
              items={[
                "Prices in naira, straight from live stock",
                "You're only charged when a number is assigned",
                "Each number is valid for 20 minutes, with a live countdown",
              ]}
            />
          </Reveal>
        </div>
        <Reveal delay={0.1} className="min-w-0">
          <PriceCheckerLazy />
        </Reveal>
      </Container>
    </section>
  );
}
