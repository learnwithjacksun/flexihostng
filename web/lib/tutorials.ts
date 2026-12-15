import { z } from "zod";

export const TUTORIAL_SERVICES = ["wallet", "numbers", "boosting", "accounts"] as const;
export type TutorialService = (typeof TUTORIAL_SERVICES)[number];

export const serviceLabel: Record<TutorialService, string> = {
  wallet: "Wallet funding",
  numbers: "Foreign Numbers",
  boosting: "Social media boosting",
  accounts: "Social media accounts",
};

/** Shape the public API returns and the UI renders. */
export type TutorialItem = { id: string; service: TutorialService; title: string; videoId: string };

const ID_RE = /^[\w-]{11}$/;

/** Pull the YouTube video id out of a watch / share / shorts / embed link. Returns null for anything else. */
export function youtubeId(input: string): string | null {
  let u: URL;
  try {
    u = new URL(input.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.replace(/^(www|m)\./, "");
  let id: string | null = null;
  if (host === "youtu.be") id = u.pathname.split("/")[1] ?? null;
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const [, first, second] = u.pathname.split("/");
    if (first === "watch") id = u.searchParams.get("v");
    else if (first === "shorts" || first === "embed" || first === "live" || first === "v") id = second ?? null;
  }
  return id && ID_RE.test(id) ? id : null;
}

export const thumbUrl = (videoId: string) => `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
export const embedUrl = (videoId: string) =>
  `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1`;

export const tutorialBody = z.object({
  service: z.enum(TUTORIAL_SERVICES),
  title: z.string().trim().min(1, "Enter a title").max(100),
  url: z
    .string()
    .trim()
    .max(300)
    .refine((v) => youtubeId(v) !== null, "Paste a valid YouTube link (youtube.com/watch?v=… or youtu.be/…)"),
  enabled: z.boolean().optional(),
});
