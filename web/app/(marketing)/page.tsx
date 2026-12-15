import type { Metadata } from "next";
import Audience from "@/components/landing/audience";
import BotPromo from "@/components/landing/bot-promo";
import Contact from "@/components/landing/contact";
import CtaBand from "@/components/landing/cta-band";
import DeveloperApi from "@/components/landing/developer-api";
import FaqSection from "@/components/landing/faq-section";
import Features from "@/components/landing/features";
import Hero from "@/components/landing/hero";
import HowItWorks from "@/components/landing/how-it-works";
import Platforms from "@/components/landing/platforms";
import PriceChecker from "@/components/landing/price-checker";
import Services from "@/components/landing/services";
import Spotlights from "@/components/landing/spotlights";
import Testimonials from "@/components/landing/testimonials";
import TutorialsSection from "@/components/landing/tutorials-section";
import { site } from "@/lib/site";

const title = "FlexiHost: foreign numbers, social media boosting & accounts";

export const metadata: Metadata = {
  title: { absolute: title },
  description: site.description,
  alternates: { canonical: "/" },
  openGraph: { title, description: site.description, url: "/", siteName: site.name, type: "website" },
  twitter: { card: "summary_large_image", title, description: site.description },
};

export default function Home() {
  return (
    <>
      <Hero />
      <Platforms />
      <Services />
      <Spotlights />
      <PriceChecker />
      <HowItWorks />
      <TutorialsSection />
      <Features />
      <Audience />
      <BotPromo />
      <DeveloperApi />
      <Testimonials />
      <FaqSection />
      <Contact />
      <CtaBand />
    </>
  );
}
