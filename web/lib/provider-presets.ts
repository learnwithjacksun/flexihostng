import type { ProviderDoc } from "@/models/provider";

export type Kind = ProviderDoc["kind"];

export type Preset = {
  id: string;
  title: string;
  description: string;
  kind: Kind;
  adapter: "smm-v2" | "youngpg-accounts" | "youngpg-numbers";
  /** Fixed API URL, or a template with {domain} that the admin fills in. */
  url?: string;
  urlTemplate?: string;
  /** Let the admin type any URL (Custom API). */
  customUrl?: boolean;
  /** Let the admin pick the service kind (Custom API). */
  pickKind?: boolean;
  suggestedName: string;
  hint?: string;
};

export const presets: Preset[] = [
  {
    id: "smm-panel",
    title: "Perfect Panel / SMM panel",
    description: "Any panel that offers the standard API v2 (Perfect Panel, JustAnotherPanel, SMMGen, Peakerr…).",
    kind: "smm",
    adapter: "smm-v2",
    urlTemplate: "https://{domain}/api/v2",
    suggestedName: "SMM panel",
    hint: "Enter the panel's domain, for example mypanel.com. We build the API URL for you.",
  },
  {
    id: "youngpg-media",
    title: "YoungPG Media",
    description: "Social media accounts reseller API.",
    kind: "accounts",
    adapter: "youngpg-accounts",
    url: "https://youngpgmedia.com.ng",
    suggestedName: "YoungPG Media",
    hint: "Use an API key created in your YoungPG Media API dashboard.",
  },
  {
    id: "youngpg-virtual",
    title: "YoungPG Virtual",
    description: "Virtual numbers for SMS and OTP (SMS-Activate style API).",
    kind: "numbers",
    adapter: "youngpg-numbers",
    url: "https://youngpgvirtual.com/stubs/handler_api.php",
    suggestedName: "YoungPG Virtual",
    hint: "Use the API key emailed to you when YoungPG Virtual approved your request.",
  },
  {
    id: "custom",
    title: "Custom API",
    description: "Any other provider with a compatible API. You choose the type and enter the full URL.",
    kind: "smm",
    adapter: "smm-v2",
    customUrl: true,
    pickKind: true,
    suggestedName: "",
    hint: "Boosting: SMM API v2. Numbers: SMS-Activate style API. Accounts: YoungPG-style reseller API. A provider with a different format needs a new adapter.",
  },
];

/** Custom API: which adapter handles each service type. */
export const adapterForKind: Record<Kind, Preset["adapter"]> = {
  smm: "smm-v2",
  numbers: "youngpg-numbers",
  accounts: "youngpg-accounts",
};

export const kindMeta: Record<Kind, { label: string; plural: string; blurb: string }> = {
  smm: { label: "Social media boosting", plural: "SMM panels", blurb: "Followers, likes and views" },
  numbers: { label: "Virtual numbers", plural: "Virtual number providers", blurb: "SMS and OTP numbers" },
  accounts: { label: "Social media accounts", plural: "Account providers", blurb: "Ready-made accounts" },
};

/** Normalise what an admin typed into the domain/URL field. */
export function buildUrl(preset: Preset, input: string): string {
  if (preset.url) return preset.url;
  const v = input.trim();
  if (preset.customUrl) return /^https?:\/\//i.test(v) ? v : `https://${v}`;
  const domain = v.replace(/^https?:\/\//i, "").replace(/\/.*$/, "");
  return preset.urlTemplate ? preset.urlTemplate.replace("{domain}", domain) : v;
}
