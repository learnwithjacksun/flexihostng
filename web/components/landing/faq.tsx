"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { HugeiconsIcon } from "@hugeicons/react";
import { PlusSignIcon } from "@hugeicons/core-free-icons";
import { faqs } from "@/lib/faq";

function Item({ q, a, open, onToggle }: { q: string; a: string; open: boolean; onToggle: () => void }) {
  const id = useId();
  return (
    <div className="border-b border-border last:border-b-0">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={onToggle}
          className="flex w-full items-center justify-between gap-6 py-5 text-left text-[15px] font-semibold sm:text-base"
        >
          {q}
          <span
            className={`flex size-8 shrink-0 items-center justify-center rounded-full border transition ${
              open ? "rotate-45 border-brand bg-brand text-brand-foreground" : "border-border"
            }`}
          >
            <HugeiconsIcon icon={PlusSignIcon} size={16} />
          </span>
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={id}
            role="region"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <p className="pb-5 pr-12 text-sm leading-relaxed text-muted">{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function FaqAccordion() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div>
      <div className="rounded-[28px] border border-border bg-background px-6 sm:px-8">
        {faqs.map((f, i) => (
          <Item key={f.q} q={f.q} a={f.a} open={open === i} onToggle={() => setOpen(open === i ? null : i)} />
        ))}
      </div>
      <p className="mt-6 text-sm text-muted">
        Still have a question?{" "}
        <Link href="#contact" className="font-semibold text-brand underline-offset-4 hover:underline">
          Send us a message
        </Link>
        .
      </p>
    </div>
  );
}
