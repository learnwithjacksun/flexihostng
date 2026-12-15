"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HugeiconsIcon } from "@hugeicons/react";
import { SquareLockPasswordIcon } from "@hugeicons/core-free-icons";
import OtpInput from "@/components/ui/otp-input";
import { ApiError, api } from "@/lib/api-client";

type Status = { unlocked: boolean; sentTo: string };

const RESEND_SECONDS = 30;

export const adminStatusKey = ["admin-unlock"] as const;

export function useAdminStatus() {
  return useQuery({ queryKey: adminStatusKey, queryFn: () => api<Status>("/api/admin/unlock") });
}

/**
 * Admins must enter a one-time 5-digit code, emailed to their own address, before anything in /admin renders
 * or loads. The code is sent as soon as the gate opens. Looks and behaves like the sign-in OTP step.
 */
export default function UnlockGate({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const { data, isPending } = useAdminStatus();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [cooldown, setCooldown] = useState(RESEND_SECONDS);
  const autoSent = useRef(false);

  const send = useMutation({
    mutationFn: () => api("/api/admin/unlock", {}, "PUT"),
    onSuccess: () => {
      setCooldown(RESEND_SECONDS);
      setError("");
      setNote("We sent you a new code.");
    },
    onError: (e: Error) => {
      // Reloading within 30s of the last email: the earlier code is still valid.
      if (e instanceof ApiError && e.status === 429) setNote("A code was just emailed to you. Check your inbox.");
      else setError(e.message);
    },
  });

  const unlock = useMutation({
    mutationFn: (c: string) => api("/api/admin/unlock", { code: c }),
    onSuccess: () => {
      setCode("");
      setError("");
      queryClient.invalidateQueries({ queryKey: adminStatusKey });
    },
    onError: (e: Error) => {
      setError(e.message);
      setNote("");
      setCode("");
    },
  });

  const locked = data !== undefined && !data.unlocked;

  // Email the code once, as soon as we know this session is locked.
  useEffect(() => {
    if (!locked || autoSent.current) return;
    autoSent.current = true;
    send.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locked]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  if (data?.unlocked) return <>{children}</>;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Admin access code"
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
            <h2 className="mt-4 text-2xl font-bold tracking-tight">Enter your access code</h2>
            <p className="mt-2 text-sm text-muted">
              {send.isPending ? "Sending a 5-digit code to " : "We sent a 5-digit code to "}
              <span className="font-medium text-foreground">{data?.sentTo}</span>. Enter it to open the dashboard.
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
                autoFocus
                label="Code digit"
              />
            </div>
            {error && <p className="mt-3 text-center text-xs text-red-500">{error}</p>}
            {!error && note && <p className="mt-3 text-center text-xs text-muted">{note}</p>}
            <p className="mt-6 text-center text-sm text-muted">
              {cooldown > 0 ? (
                `Resend code in ${cooldown}s`
              ) : (
                <button type="button" onClick={() => send.mutate()} disabled={send.isPending} className="font-medium text-foreground underline">
                  Resend code
                </button>
              )}
            </p>
            <Link href="/" className="mt-3 block text-center text-sm text-muted hover:text-foreground">
              Back to site
            </Link>
          </>
        )}
      </motion.div>
    </div>
  );
}
