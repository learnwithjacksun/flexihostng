"use client";

import { useEffect } from "react";
import { useAuthStore } from "@/lib/auth-store";
import { useMe, type Me } from "@/lib/use-me";

/** Renders children only for signed-in users; otherwise prompts the sign-in modal. */
export default function RequireAuth({
  children,
}: {
  children: (me: Me) => React.ReactNode;
}) {
  const { data: me, isPending } = useMe();
  const openModal = useAuthStore((s) => s.openModal);

  useEffect(() => {
    if (!isPending && !me) openModal();
  }, [isPending, me, openModal]);

  if (isPending) return <p className="py-20 text-center text-muted">Loading…</p>;
  if (!me) {
    return (
      <div className="py-20 text-center">
        <p className="text-muted">Sign in to continue.</p>
        <button
          type="button"
          onClick={() => openModal()}
          className="mt-4 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-ink-foreground"
        >
          Sign in
        </button>
      </div>
    );
  }
  return <>{children(me)}</>;
}
