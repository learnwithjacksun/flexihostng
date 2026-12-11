"use client";

import { useEffect, useState } from "react";
import Select from "@/components/ui/select";

export type NavGroup = { title: string; items: { id: string; label: string }[] };

/**
 * Desktop: sticky sidebar that highlights the section in view.
 * Phones: a sticky "Jump to section" dropdown (same custom Select as the rest of the site).
 */
export default function DocsNav({ groups }: { groups: NavGroup[] }) {
  const ids = groups.flatMap((g) => g.items.map((i) => i.id));
  const [active, setActive] = useState(ids[0]);

  useEffect(() => {
    const els = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => !!el);
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-90px 0px -65% 0px" },
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function go(id: string) {
    setActive(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    history.replaceState(null, "", `#${id}`);
  }

  const options = groups.flatMap((g) => g.items.map((i) => ({ value: i.id, label: i.label, hint: g.title })));

  return (
    <>
      {/* Phones and tablets */}
      <div className="sticky top-[70px] z-30 -mx-4 border-b border-border bg-background/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:hidden">
        <Select searchable aria-label="Jump to section" options={options} value={active} onChange={go} />
      </div>

      {/* Desktop */}
      <nav aria-label="Documentation" className="sticky top-24 hidden max-h-[calc(100vh-7rem)] overflow-y-auto pb-10 pr-2 lg:block">
        {groups.map((g) => (
          <div key={g.title} className="mb-6">
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted">{g.title}</p>
            <ul className="space-y-0.5">
              {g.items.map((i) => (
                <li key={i.id}>
                  <a
                    href={`#${i.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      go(i.id);
                    }}
                    className={`block rounded-lg px-3 py-1.5 text-sm transition ${
                      active === i.id ? "bg-brand/10 font-semibold text-brand" : "text-foreground/70 hover:bg-surface hover:text-foreground"
                    }`}
                  >
                    {i.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </>
  );
}
