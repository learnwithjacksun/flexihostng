"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import { Copy01Icon, Tick02Icon } from "@hugeicons/core-free-icons";

async function writeClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for non-secure contexts / older browsers.
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/** Copy button with an icon and a "Copied" state that reverts after 2 seconds. */
export default function CopyButton({
  text,
  label,
  variant = "labelled",
  className = "",
}: {
  text: string;
  label?: string;
  /** "icon" = icon only, "labelled" = icon + text. */
  variant?: "icon" | "labelled";
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  async function copy(e: React.MouseEvent) {
    e.stopPropagation();
    if (await writeClipboard(text)) {
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } else {
      toast.error("Couldn't copy. Select the text and copy it manually.");
    }
  }

  const text_ = copied ? "Copied" : (label ?? "Copy");

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? "Copied" : (label ?? "Copy to clipboard")}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border text-xs font-semibold transition ${
        variant === "icon" ? "size-8 justify-center" : "px-3.5 py-1.5"
      } ${copied ? "border-green-500/40 bg-green-500/10 text-green-600" : "border-border hover:bg-surface"} ${className}`}
    >
      <HugeiconsIcon icon={copied ? Tick02Icon : Copy01Icon} size={14} />
      {variant === "labelled" && <span aria-live="polite">{text_}</span>}
    </button>
  );
}
