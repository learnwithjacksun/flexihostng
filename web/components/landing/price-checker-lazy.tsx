"use client";

import { useRef } from "react";
import dynamic from "next/dynamic";
import { useInView } from "framer-motion";

// Loaded only near the viewport: keeps the flag set and the options request off the initial page load.
const PriceCheckerCard = dynamic(() => import("./price-checker-card"), {
  ssr: false,
  loading: () => <Placeholder />,
});

function Placeholder() {
  return <div className="h-[430px] animate-pulse sm:h-[470px] rounded-[28px] border border-border bg-background" aria-hidden />;
}

export default function PriceCheckerLazy() {
  const ref = useRef<HTMLDivElement>(null);
  const near = useInView(ref, { once: true, margin: "300px 0px" });
  return <div ref={ref}>{near ? <PriceCheckerCard /> : <Placeholder />}</div>;
}
