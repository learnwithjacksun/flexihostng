import type { Brand } from "@/lib/brands";
import { luminance } from "@/lib/brands";

/** Brand glyph in its official colour. Near-black brands (X, TikTok, Threads…) flip to the text colour in dark mode. */
export function BrandGlyph({ brand, size = 18 }: { brand?: Brand; size?: number }) {
  if (!brand) {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className="text-muted" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
      </svg>
    );
  }
  const dark = luminance(brand.hex) < 0.2;
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      role="img"
      aria-label={brand.label}
      className={dark ? "fill-foreground" : ""}
      style={dark ? undefined : { fill: brand.hex }}
    >
      <path d={brand.path} />
    </svg>
  );
}

/** Rounded tile holding the glyph, tinted with the brand colour. */
export function BrandTile({ brand, size = 40 }: { brand?: Brand; size?: number }) {
  const dark = brand ? luminance(brand.hex) < 0.2 : true;
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-2xl ${dark ? "bg-foreground/5" : ""} ${brand ? "" : "bg-surface"}`}
      style={{
        width: size,
        height: size,
        backgroundColor: brand && !dark ? `color-mix(in srgb, ${brand.hex} 12%, transparent)` : undefined,
      }}
    >
      <BrandGlyph brand={brand} size={Math.round(size * 0.5)} />
    </span>
  );
}
