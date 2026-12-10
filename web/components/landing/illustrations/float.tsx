"use client";

import { motion } from "framer-motion";

/** Slow up-and-down drift for decorative cards. Under "reduce motion" the LandingMotion config keeps it still. */
export default function Float({
  children,
  className,
  delay = 0,
  distance = 10,
  duration = 6,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  distance?: number;
  duration?: number;
}) {
  return (
    <motion.div
      className={className}
      animate={{ y: [0, -distance, 0] }}
      transition={{ duration, delay, repeat: Infinity, ease: "easeInOut" }}
    >
      {children}
    </motion.div>
  );
}
