import Image from "next/image";
import Link from "next/link";
import GetStartedButton from "./get-started-button";
import Reveal from "./reveal";
import { Container } from "./section";

export default function CtaBand() {
  return (
    <section className="pb-20 sm:pb-28">
      <Container>
        <Reveal>
          <div className="relative overflow-hidden rounded-[40px] bg-mesh px-6 py-16 text-center text-white sm:px-12 sm:py-20">
            <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden />
            {/* The shield from the logo, as a faint watermark */}
            <Image
              src="/brand/icon-white.png"
              alt=""
              width={99}
              height={109}
              className="pointer-events-none absolute -bottom-24 left-1/2 w-[340px] -translate-x-1/2 opacity-[0.06] sm:w-[420px]"
            />
            <div className="relative">
              <h2 className="mx-auto max-w-2xl text-3xl font-bold tracking-tight text-balance sm:text-5xl">
                Everything you need online, in one place
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-white/75 sm:text-lg">
                Create your free account in seconds, fund your wallet and get your first order delivered today.
              </p>
              <div className="mt-9 flex flex-wrap justify-center gap-3">
                <GetStartedButton className="bg-white text-brand-ink hover:bg-lavender" signedOutLabel="Create free account" />
                <Link
                  href="#prices"
                  className="inline-flex items-center rounded-full border border-white/25 px-6 py-3.5 text-sm font-semibold transition hover:bg-white/10"
                >
                  Check prices
                </Link>
              </div>
              <p className="mt-10 text-xs font-medium uppercase tracking-[0.2em] text-white/50">
                Flexibility • Connectivity • Speed • Trust • Growth • Global Reach
              </p>
            </div>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
