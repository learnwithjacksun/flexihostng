"use client";

import { useState, useSyncExternalStore } from "react";
import { CODE_BG } from "@/lib/highlight-colors";
import CopyCode from "./copy-code";

type Tab = { label: string; html: string; copy: string };

// Shared tab choice per group, remembered across visits. Server render + hydration use the first tab.
const listeners = new Set<() => void>();
const storageKey = (group: string) => `fh-docs-tab:${group}`;
function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}
function readChoice(group: string) {
  try {
    return localStorage.getItem(storageKey(group));
  } catch {
    return null;
  }
}
function writeChoice(group: string, label: string) {
  try {
    localStorage.setItem(storageKey(group), label);
  } catch {}
  listeners.forEach((l) => l());
}

export default function CodeTabsClient({ tabs, title, group }: { tabs: Tab[]; title?: string; group?: string }) {
  const [local, setLocal] = useState(tabs[0]?.label);
  const shared = useSyncExternalStore(
    subscribe,
    () => (group ? readChoice(group) : null),
    () => null,
  );
  const active = (group && shared && tabs.some((t) => t.label === shared) ? shared : local) ?? tabs[0]?.label;
  const current = tabs.find((t) => t.label === active) ?? tabs[0];

  function choose(label: string) {
    setLocal(label);
    if (group) writeChoice(group, label);
  }

  return (
    <div className="code-surface overflow-hidden rounded-2xl border border-white/10" style={{ backgroundColor: CODE_BG }}>
      <div className="flex items-center gap-2 border-b border-white/10 py-1.5 pl-2 pr-2">
        {title && <span className="hidden shrink-0 pl-2 pr-1 text-xs font-medium text-white/60 sm:inline">{title}</span>}
        <div className="no-scrollbar flex min-w-0 flex-1 gap-1 overflow-x-auto" role="tablist">
          {tabs.map((t) => (
            <button
              key={t.label}
              type="button"
              role="tab"
              aria-selected={t.label === current?.label}
              onClick={() => choose(t.label)}
              className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                t.label === current?.label ? "bg-white/12 text-white" : "text-white/55 hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {current && <CopyCode text={current.copy} />}
      </div>
      {current && <div className="shiki-wrap" role="tabpanel" dangerouslySetInnerHTML={{ __html: current.html }} />}
    </div>
  );
}
