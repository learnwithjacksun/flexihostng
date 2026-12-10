"use client";

import { useLayoutEffect } from "react";
import { preferredTheme } from "@/lib/theme";

/**
 * Keeps the page in light mode while mounted (client-side navigation from a dark app page included),
 * then restores the user's own theme on the way out. Layout effects run before paint, so neither switch flashes.
 */
export default function ForceLightTheme() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = "light";
    return () => {
      root.dataset.theme = preferredTheme();
    };
  }, []);
  return null;
}
