"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { PlayCircleIcon } from "@hugeicons/core-free-icons";
import type { TutorialService } from "@/lib/tutorials";
import { useTutorials } from "@/lib/use-tutorials";

/** Event the landing tutorials section listens for, to switch to the matching tab. */
export const TUTORIAL_TAB_EVENT = "flexihost:tutorial-tab";

/**
 * "Watch tutorial" pill for a landing service section. Scrolls to the main tutorials section
 * and switches it to this service's videos. Hidden until the admin has added a video for
 * the service, because the section itself stays hidden when it has nothing to show.
 */
export default function WatchTutorialLink({
  service,
  size = "sm",
  className = "",
}: {
  service: TutorialService;
  size?: "sm" | "lg";
  className?: string;
}) {
  const { items } = useTutorials(service);
  if (items.length === 0) return null;

  function go() {
    window.dispatchEvent(new CustomEvent(TUTORIAL_TAB_EVENT, { detail: service }));
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("tutorials")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }

  return (
    <button
      type="button"
      onClick={go}
      className={`inline-flex items-center gap-1.5 rounded-full border border-border font-semibold transition hover:bg-surface ${
        size === "lg" ? "px-5 py-3.5 text-sm" : "px-3 py-1.5 text-xs"
      } ${className}`}
    >
      <HugeiconsIcon icon={PlayCircleIcon} size={18} className="text-brand" />
      Watch tutorial
    </button>
  );
}
