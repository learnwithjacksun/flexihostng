/** Public site details shared by the landing page, footer, legal pages and SEO files. */

// Support channels and bot links are set in Admin → Settings: see lib/site-links.ts.

/** Sections of the landing page, linked from the header and footer on every page. */
export const pageLinks = [
  { href: "/#services", label: "Services" },
  { href: "/#prices", label: "Prices" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#faq", label: "FAQ" },
  { href: "/#contact", label: "Contact" },
];

/** JaccForms form keys (public by design: they only allow posting a submission). */
export const formKeys = {
  contact: process.env.NEXT_PUBLIC_JACCFORMS_CONTACT_KEY,
  newsletter: process.env.NEXT_PUBLIC_JACCFORMS_NEWSLETTER_KEY,
};

export const site = {
  name: "FlexiHost",
  tagline: "The all-in-one digital hub",
  description:
    "Foreign numbers for OTP verification, social media boosting and ready-to-use social media accounts, paid from one naira wallet and delivered instantly.",
  values: ["Flexibility", "Connectivity", "Speed", "Trust", "Growth", "Global Reach"],
};

/** Absolute base URL for metadata, sitemap and robots. Server-only (APP_URL is not public). */
export function siteUrl() {
  return (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "");
}

/** Bump when the Terms or Privacy text changes. */
export const LEGAL_UPDATED = "10 December 2026";
