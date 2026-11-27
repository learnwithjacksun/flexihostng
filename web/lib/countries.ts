import * as Flags from "country-flag-icons/react/3x2";

const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/&/g, "and").replace(/\bthe\b/g, "").replace(/[^a-z0-9]+/g, " ").trim();

// Provider-style names that differ from CLDR English region names.
const ALIASES: Record<string, string> = {
  usa: "US", "united states of america": "US", america: "US", "united states virtual": "US",
  uk: "GB", england: "GB", "great britain": "GB", britain: "GB",
  russia: "RU", "russian federation": "RU", ukraine: "UA", belarus: "BY", moldova: "MD",
  "ivory coast": "CI", "cote d ivoire": "CI", "dr congo": "CD", "congo dem republic": "CD", "congo democratic republic": "CD",
  "democratic republic of congo": "CD", "democratic republic of the congo": "CD", "congo kinshasa": "CD", congo: "CG",
  "czech republic": "CZ", czechia: "CZ", "south korea": "KR", korea: "KR", "north korea": "KP", laos: "LA",
  vietnam: "VN", "viet nam": "VN", syria: "SY", iran: "IR", tanzania: "TZ", bolivia: "BO", venezuela: "VE",
  brunei: "BN", macedonia: "MK", "north macedonia": "MK", swaziland: "SZ", eswatini: "SZ", "cape verde": "CV",
  "east timor": "TL", "timor leste": "TL", "hong kong": "HK", macau: "MO", macao: "MO", palestine: "PS",
  "myanmar burma": "MM", burma: "MM", "trinidad and tobago": "TT", "saint kitts and nevis": "KN", "st kitts and nevis": "KN",
  "saint lucia": "LC", "st lucia": "LC", "saint vincent": "VC", "turkiye": "TR", turkey: "TR", "taiwan": "TW",
  "bosnia and herzegovina": "BA", bosnia: "BA", "puerto rico": "PR", kosovo: "XK", "uae": "AE", "united arab emirates": "AE",
  "dominican republic": "DO", "dominican rep": "DO", "central african republic": "CF", "equatorial guinea": "GQ",
  "sao tome and principe": "ST", "south sudan": "SS", "falkland islands": "FK", "reunion": "RE", "curacao": "CW",
};

let map: Map<string, string> | undefined;

function build() {
  const m = new Map<string, string>();
  let dn: Intl.DisplayNames | undefined;
  try {
    dn = new Intl.DisplayNames(["en"], { type: "region" });
  } catch {}
  for (const code of Object.keys(Flags)) {
    if (!/^[A-Z]{2}$/.test(code)) continue;
    const n = dn?.of(code);
    if (n && n !== code) m.set(norm(n), code);
  }
  for (const [k, v] of Object.entries(ALIASES)) m.set(norm(k), v);
  return m;
}

/** Best-effort ISO alpha-2 from a country name; undefined if unknown. */
export function isoFor(name: string): string | undefined {
  map ??= build();
  const n = norm(name);
  return map.get(n) ?? map.get(norm(name.replace(/\(.*?\)/g, "")));
}
