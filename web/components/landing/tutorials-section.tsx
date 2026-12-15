"use client";

import { useEffect, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { PlayIcon } from "@hugeicons/core-free-icons";
import TutorialModal from "@/components/tutorials/tutorial-modal";
import { TUTORIAL_SERVICES, serviceLabel, thumbUrl, type TutorialService } from "@/lib/tutorials";
import { useTutorials } from "@/lib/use-tutorials";
import { Container, SectionHeading } from "./section";
import { TUTORIAL_TAB_EVENT } from "./watch-tutorial-link";

/** Video how-tos added by the admin, tabbed by service. Hidden until at least one video exists. */
export default function TutorialsSection() {
  const { items } = useTutorials();
  const [picked, setPicked] = useState<TutorialService | null>(null);
  const [playing, setPlaying] = useState<number | null>(null);

  // A card's "Watch tutorial" button asks us to show that service's videos.
  useEffect(() => {
    const onTab = (e: Event) => setPicked((e as CustomEvent<TutorialService>).detail);
    window.addEventListener(TUTORIAL_TAB_EVENT, onTab);
    return () => window.removeEventListener(TUTORIAL_TAB_EVENT, onTab);
  }, []);

  const available = TUTORIAL_SERVICES.filter((s) => items.some((t) => t.service === s));
  if (available.length === 0) return null;
  const tab = picked && available.includes(picked) ? picked : available[0];
  const list = items.filter((t) => t.service === tab);

  return (
    <section id="tutorials" className="scroll-mt-20 py-20 sm:py-28">
      <Container>
        <SectionHeading
          eyebrow="Tutorials"
          title="Watch how it works"
          intro="Short videos that walk you through funding your wallet and placing your first order."
        />

        {available.length > 1 && (
          <div className="mt-10 flex flex-wrap justify-center gap-2" role="tablist" aria-label="Tutorial topics">
            {available.map((s) => (
              <button
                key={s}
                type="button"
                role="tab"
                aria-selected={s === tab}
                onClick={() => setPicked(s)}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                  s === tab ? "bg-ink text-ink-foreground" : "border border-border hover:bg-surface"
                }`}
              >
                {serviceLabel[s]}
              </button>
            ))}
          </div>
        )}

        <ul className={`${available.length > 1 ? "mt-8" : "mt-12"} grid gap-6 sm:grid-cols-2 lg:grid-cols-3`}>
          {list.map((t, i) => (
            <li key={t.id}>
              <button type="button" onClick={() => setPlaying(i)} className="group block w-full text-left">
                <span className="relative block aspect-video overflow-hidden rounded-[24px] border border-border bg-surface">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={thumbUrl(t.videoId)}
                    alt=""
                    loading="lazy"
                    className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <span className="absolute inset-0 flex items-center justify-center bg-black/20 transition group-hover:bg-black/35">
                    <span className="flex size-14 items-center justify-center rounded-full bg-white/95 text-brand shadow-lg transition-transform group-hover:scale-110">
                      <HugeiconsIcon icon={PlayIcon} size={24} />
                    </span>
                  </span>
                </span>
                <span className="mt-3 block text-base font-semibold tracking-tight">{t.title}</span>
                <span className="text-sm text-muted">{serviceLabel[t.service]}</span>
              </button>
            </li>
          ))}
        </ul>
      </Container>
      {playing !== null && (
        <TutorialModal items={list} startIndex={playing} heading={serviceLabel[tab]} onClose={() => setPlaying(null)} />
      )}
    </section>
  );
}
