import * as Flags from "country-flag-icons/react/3x2";
import { isoFor } from "@/lib/countries";

/** Rounded flag by country name or ISO code, with a globe fallback. */
export default function Flag({ name, iso, width = 22 }: { name?: string; iso?: string; width?: number }) {
  const code = (iso ?? (name ? isoFor(name) : undefined))?.toUpperCase();
  const Cmp = code ? (Flags as unknown as Record<string, React.ComponentType<React.SVGProps<SVGSVGElement>>>)[code] : undefined;
  const h = Math.round((width * 2) / 3);
  if (!Cmp) {
    return (
      <span className="inline-flex shrink-0 items-center justify-center rounded-[3px] bg-surface text-muted ring-1 ring-border" style={{ width, height: h }} aria-hidden>
        <svg viewBox="0 0 24 24" width={h - 4} height={h - 4} fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
        </svg>
      </span>
    );
  }
  return <Cmp width={width} height={h} className="shrink-0 rounded-[3px] ring-1 ring-black/10" aria-label={name} role="img" />;
}
