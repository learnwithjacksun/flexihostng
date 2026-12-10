import Reveal from "./reveal";

export function Container({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1240px] px-4 sm:px-6 ${className}`}>{children}</div>;
}

export function Eyebrow({ children, onDark = false }: { children: React.ReactNode; onDark?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wider ${
        onDark ? " bg-white/10 text-white" : " bg-brand/10 text-brand"
      }`}
    >
      {children}
    </span>
  );
}

/** Eyebrow + title + intro, centred by default. */
export function SectionHeading({
  eyebrow,
  title,
  intro,
  align = "center",
}: {
  eyebrow?: string;
  title: React.ReactNode;
  intro?: React.ReactNode;
  align?: "center" | "left";
}) {
  return (
    <Reveal className={align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h2 className="mt-4 text-3xl font-bold tracking-tight text-balance sm:text-[44px] sm:leading-[1.1]">{title}</h2>
      {intro && <p className="mt-4 text-base text-muted text-pretty sm:text-lg">{intro}</p>}
    </Reveal>
  );
}

/** Check-marked bullet list. */
export function Checklist({ items, onDark = false }: { items: string[]; onDark?: boolean }) {
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-3 text-[15px]">
          <span
            className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full ${
              onDark ? "bg-white/15 text-white" : "bg-brand/10 text-brand"
            }`}
            aria-hidden
          >
            <svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
            </svg>
          </span>
          <span className={onDark ? "text-white/85" : "text-foreground/85"}>{item}</span>
        </li>
      ))}
    </ul>
  );
}
