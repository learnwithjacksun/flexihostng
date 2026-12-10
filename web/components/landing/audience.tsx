import Image from "next/image";
import Reveal from "./reveal";
import { Container, SectionHeading } from "./section";

const groups = [
  {
    image: "/landing/audience-creators.jpg",
    position: "object-[68%_center]",
    alt: "A content creator setting up her phone to record",
    title: "Creators & influencers",
    text: "Grow your audience and verify new platforms fast.",
  },
  {
    image: "/landing/audience-freelancers.jpg",
    position: "object-[55%_center]",
    alt: "A young freelancer smiling at his laptop",
    title: "Freelancers & social media managers",
    text: "Handle client accounts without using your own number.",
  },
  {
    image: "/landing/audience-marketers.jpg",
    position: "object-[32%_center]",
    alt: "A marketer working on a laptop in a Lagos office",
    title: "Digital marketers & resellers",
    text: "Run campaigns at scale with clear, live prices.",
  },
  {
    image: "/landing/audience-business.jpg",
    position: "object-center",
    alt: "An entrepreneur checking her phone beside a laptop",
    title: "Online businesses",
    text: "Reliable digital tools for growing your brand online.",
  },
];

export default function Audience() {
  return (
    <section className="bg-surface/60 py-20 sm:py-28">
      <Container>
        <SectionHeading
          eyebrow="Who we serve"
          title="Made for Africa's digital economy"
          intro="From Nigeria to the rest of the world, FlexiHost gives young Africans, creators and online businesses fast, reliable access to the digital tools they rely on."
        />
        <div className="mt-14 grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
          {groups.map((g, i) => (
            <Reveal key={g.title} delay={i * 0.08}>
              <figure className="group relative aspect-[3/4] overflow-hidden rounded-[28px] bg-surface">
                <Image
                  src={g.image}
                  alt={g.alt}
                  fill
                  sizes="(min-width: 1024px) 300px, 50vw"
                  className={`object-cover transition-transform duration-700 group-hover:scale-105 ${g.position}`}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#090b11] via-[#090b11]/30 to-transparent" aria-hidden />
                <figcaption className="absolute inset-x-0 bottom-0 p-4 text-white sm:p-5">
                  <p className="text-sm font-bold sm:text-base">{g.title}</p>
                  <p className="mt-1 hidden text-xs text-white/75 sm:block">{g.text}</p>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  );
}
