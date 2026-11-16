"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HugeiconsIcon } from "@hugeicons/react";
import { SquareLockPasswordIcon } from "@hugeicons/core-free-icons";
import OtpInput from "@/components/ui/otp-input";
import { api } from "@/lib/api-client";

type Status = { unlocked: boolean; usingDefault: boolean };

export const adminStatusKey = ["admin-unlock"] as const;

export function useAdminStatus() {
  return useQuery({ queryKey: adminStatusKey, queryFn: () => api<Status>("/api/admin/unlock") });
}

/**
 * Admins must enter the 5-digit passcode before anything in /admin renders or loads.
 * Looks and behaves like the sign-in OTP step: 5 boxes, auto-submit on the last digit.
 */
export default function UnlockGate({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const { data, isPending } = useAdminStatus();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  const unlock = useMutation({
    mutationFn: (c: string) => api("/api/admin/unlock", { code: c }),
    onSuccess: () => {
      setCode("");
      setError("");
      queryClient.invalidateQueries({ queryKey: adminStatusKey });
    },
    onError: (e: Error) => {
      setError(e.message);
      setCode("");
    },
  });

  if (data?.unlocked) return <>{children}</>;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Admin passcode"
        className="w-full max-w-md rounded-3xl border border-border bg-background p-7 shadow-2xl"
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.2 }}
      >
        {isPending ? (
          <p className="py-10 text-center text-muted">Loading…</p>
        ) : (
          <>
            <span className="flex size-12 items-center justify-center rounded-2xl bg-brand/20">
              <HugeiconsIcon icon={SquareLockPasswordIcon} size={24} />
            </span>
            <h2 className="mt-4 text-2xl font-bold tracking-tight">Enter admin passcode</h2>
            <p className="mt-2 text-sm text-muted">
              Enter your 5-digit admin passcode to open the dashboard.
            </p>
            <div className="mt-6">
              <OtpInput
                value={code}
                onChange={(v) => {
                  setCode(v);
                  setError("");
                }}
                onComplete={(c) => !unlock.isPending && unlock.mutate(c)}
                disabled={unlock.isPending}
                invalid={!!error}
                mask
                autoFocus
                label="Passcode digit"
              />
            </div>
            {error && <p className="mt-3 text-center text-xs text-red-500">{error}</p>}
            <Link href="/" className="mt-6 block text-center text-sm text-muted hover:text-foreground">
              Back to site
            </Link>
          </>
        )}
      </motion.div>
    </div>
  );
}
