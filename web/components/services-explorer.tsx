"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { HugeiconsIcon } from "@hugeicons/react";
import { Search01Icon } from "@hugeicons/core-free-icons";
import { categories, services } from "@/lib/services";
import ServiceCard from "./service-card";

export default function ServicesExplorer() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<(typeof categories)[number]["id"]>("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return services.filter(
      (s) =>
        (category === "all" || s.category === category) &&
        (!q || `${s.title} ${s.description}`.toLowerCase().includes(q)),
    );
  }, [query, category]);

  return (
    <main className="mx-auto w-full max-w-[1240px] px-4 pb-16 pt-8 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Explore our services</h1>
      <p className="mt-3 max-w-xl text-muted">
        Boost your socials, get virtual numbers and buy social media accounts, all in one place.
      </p>

      <div className="mt-8 flex items-center rounded-full border border-border bg-surface py-1.5 pl-6 pr-1.5">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="What type of tool are you looking for?"
          className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted"
          aria-label="Search services"
        />
        <button
          type="button"
          aria-label="Search"
          className="flex size-11 items-center justify-center rounded-full bg-brand text-white transition hover:brightness-95"
        >
          <HugeiconsIcon icon={Search01Icon} size={20} />
        </button>
      </div>

      <div className="no-scrollbar -mx-4 mt-6 flex gap-3 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategory(c.id)}
            className={`shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition ${
              category === c.id
                ? "border-ink bg-ink text-ink-foreground"
                : "border-border bg-surface hover:border-muted"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <motion.div layout className="mt-8 grid gap-x-5 gap-y-8 grid-cols-2 lg:grid-cols-3">
        <AnimatePresence mode="popLayout">
          {filtered.map((s) => (
            <ServiceCard key={s.id} service={s} />
          ))}
        </AnimatePresence>
      </motion.div>

      {filtered.length === 0 && (
        <p className="py-20 text-center text-muted">No services match your search.</p>
      )}
    </main>
  );
}
