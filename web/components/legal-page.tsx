import Link from "next/link";
import { LEGAL_UPDATED } from "@/lib/site";

export type LegalSection = { title: string; body: React.ReactNode };

/** Shared layout for the Terms and Privacy pages: title, last-updated date, contents and numbered sections. */
export default function LegalPage({ title, intro, sections }: { title: string; intro: React.ReactNode; sections: LegalSection[] }) {
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 pb-20 pt-12 sm:px-6 sm:pt-16">
      <div className="grid gap-12 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block">
          <nav aria-label="On this page" className="sticky top-28">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">On this page</p>
            <ol className="mt-4 space-y-2.5 text-sm">
              {sections.map((s, i) => (
                <li key={s.title}>
                  <a href={`#${slug(s.title)}`} className="text-foreground/75 hover:text-brand">
                    {i + 1}. {s.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </aside>

        <article className="max-w-3xl">
          <p className="text-sm text-muted">Last updated {LEGAL_UPDATED}</p>
          <h1 className="mt-2 text-4xl font-bold tracking-tight sm:text-5xl">{title}</h1>
          <div className="mt-6 text-[15px] leading-relaxed text-foreground/85">{intro}</div>

          <div className="mt-10 space-y-10">
            {sections.map((s, i) => (
              <section key={s.title} id={slug(s.title)} className="scroll-mt-24">
                <h2 className="text-xl font-bold tracking-tight">
                  {i + 1}. {s.title}
                </h2>
                <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-foreground/85 [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_ul]:space-y-2">
                  {s.body}
                </div>
              </section>
            ))}
          </div>

          <p className="mt-14 rounded-2xl bg-surface p-5 text-sm text-muted">
            Questions about this page? <Link href="/#contact" className="font-semibold text-brand hover:underline">Contact us</Link>.
          </p>
        </article>
      </div>
    </div>
  );
}
