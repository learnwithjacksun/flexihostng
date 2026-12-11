"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Copy01Icon, Tick02Icon } from "@hugeicons/core-free-icons";

/** Copy button for dark code blocks. */
export default function CopyCode({ text, className = "" }: { text: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? "Copied" : "Copy code"}
      className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-medium text-white/60 transition hover:bg-white/10 hover:text-white ${className}`}
    >
      <HugeiconsIcon icon={copied ? Tick02Icon : Copy01Icon} size={14} className={copied ? "text-emerald-400" : ""} />
      {copied ? "Copied" : "Copy"}
    </button>
  );
}
