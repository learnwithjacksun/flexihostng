"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { HugeiconsIcon } from "@hugeicons/react";
import { ShoppingBag01Icon } from "@hugeicons/core-free-icons";
import type { Service } from "@/lib/services";

const hrefs: Record<Service["category"], string> = {
  accounts: "/accounts",
  smm: "/boosting",
  numbers: "/numbers",
};

export default function ServiceCard({ service }: { service: Service }) {
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.25 }}
      className="group"
    >
      <Link href={hrefs[service.category]} className="block">
      <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-surface">
        <Image
          src={service.image}
          alt={service.title}
          fill
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />
      </div>
      <div className="mt-3 px-1">
        <div className="flex sm:items-center justify-between sm:gap-2 flex-wrap">
          <h3 className="text-[15px] font-semibold truncate">{service.title}</h3>
          <span className="flex shrink-0 items-center gap-1 text-xs text-muted">
            <HugeiconsIcon icon={ShoppingBag01Icon} size={14} />
            {service.available} available
          </span>
        </div>
        <p className="mt-1.5 truncate text-xs text-muted">{service.description}</p>
      </div>
      </Link>
    </motion.article>
  );
}
