"use client";

import { MotionConfig } from "framer-motion";

/**
 * Respect "reduce motion" for every animation on the marketing pages: framer-motion drops movement
 * (transforms) for those users and keeps gentle fades, without changing the server-rendered markup.
 */
export default function LandingMotion({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
