"use client";

import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { useAuthStore } from "@/lib/auth-store";
import { useMe } from "@/lib/use-me";

/** Signed out: opens the sign-in modal. Signed in: goes straight to virtual numbers. */
export default function GetStartedButton({
  className = "",
  signedOutLabel = "Get started free",
  signedInLabel = "Get a number",
  signedInHref = "/numbers",
}: {
  className?: string;
  signedOutLabel?: string;
  signedInLabel?: string;
  signedInHref?: string;
}) {
  const { data: me } = useMe();
  const openModal = useAuthStore((s) => s.openModal);
  const cls = `group inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition ${className}`;
  const arrow = <HugeiconsIcon icon={ArrowRight01Icon} size={18} className="transition-transform group-hover:translate-x-0.5" />;

  if (me) {
    return (
      <Link href={signedInHref} className={cls}>
        {signedInLabel}
        {arrow}
      </Link>
    );
  }
  return (
    <button type="button" onClick={() => openModal()} className={cls}>
      {signedOutLabel}
      {arrow}
    </button>
  );
}
