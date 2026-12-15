"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon, PlayIcon } from "@hugeicons/core-free-icons";
import { embedUrl, thumbUrl, type TutorialItem } from "@/lib/tutorials";

/** Plays one tutorial in a dialog; with several videos, a list below switches between them. */
export default function TutorialModal({
  items,
  startIndex = 0,
  heading,
  onClose,
}: {
  items: TutorialItem[];
  startIndex?: number;
  heading?: string;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(Math.min(startIndex, items.length - 1));
  const current = items[index];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!current) return null;
  // Portal: callers can sit inside transformed ancestors (hover-lift cards), which would trap `fixed`.
  return createPortal(
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-6"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      >
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={current.title}
          className="flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-border bg-background shadow-2xl"
          initial={{ opacity: 0, y: 16, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
        >
          <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-4">
            <div className="min-w-0">
              {heading && <p className="text-xs font-semibold uppercase tracking-wide text-brand">{heading}</p>}
              <h2 className="truncate text-lg font-bold tracking-tight">{current.title}</h2>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface">
              <HugeiconsIcon icon={Cancel01Icon} size={18} />
            </button>
          </div>
          <div className="overflow-y-auto">
            <div className="aspect-video w-full bg-black">
              <iframe
                key={current.videoId}
                src={embedUrl(current.videoId)}
                title={current.title}
                className="size-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>
            {items.length > 1 && (
              <ul className="space-y-1 p-3">
                {items.map((t, i) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => setIndex(i)}
                      aria-current={i === index}
                      className={`flex w-full items-center gap-3 rounded-2xl p-2 text-left transition hover:bg-surface ${i === index ? "bg-surface" : ""}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={thumbUrl(t.videoId)} alt="" loading="lazy" className="aspect-video w-24 shrink-0 rounded-lg bg-surface object-cover" />
                      <span className="min-w-0 flex-1 text-sm font-medium">{t.title}</span>
                      {i === index && <HugeiconsIcon icon={PlayIcon} size={16} className="shrink-0 text-brand" />}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>,
    document.body,
  );
}
