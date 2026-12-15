"use client";

import { useQuery } from "@tanstack/react-query";
import type { TutorialItem, TutorialService } from "@/lib/tutorials";

/** All enabled tutorial videos (one shared request), optionally narrowed to one service. */
export function useTutorials(service?: TutorialService) {
  const q = useQuery({
    queryKey: ["tutorials"],
    queryFn: async () => {
      const res = await fetch("/api/tutorials");
      return ((await res.json()) as { items: TutorialItem[] }).items;
    },
    staleTime: 5 * 60 * 1000,
  });
  const items = (service ? q.data?.filter((t) => t.service === service) : q.data) ?? [];
  return { items, isPending: q.isPending };
}
