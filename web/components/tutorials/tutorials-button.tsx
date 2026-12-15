"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { PlayCircleIcon } from "@hugeicons/core-free-icons";
import { serviceLabel, type TutorialService } from "@/lib/tutorials";
import { useTutorials } from "@/lib/use-tutorials";
import TutorialModal from "./tutorial-modal";

/** "How to…" pill that opens the service's tutorial videos. Renders nothing until the admin adds one. */
export default function TutorialsButton({
  service,
  label = "Watch tutorial",
  className = "",
}: {
  service: TutorialService;
  label?: string;
  className?: string;
}) {
  const { items } = useTutorials(service);
  const [open, setOpen] = useState(false);
  if (items.length === 0) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex items-center gap-1.5 rounded-full border border-border px-3.5 py-1.5 text-sm font-semibold transition hover:bg-surface ${className}`}
      >
        <HugeiconsIcon icon={PlayCircleIcon} size={18} className="text-brand" />
        {label}
      </button>
      {open && <TutorialModal items={items} heading={serviceLabel[service]} onClose={() => setOpen(false)} />}
    </>
  );
}
