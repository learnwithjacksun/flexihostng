"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useAuthStore } from "@/lib/auth-store";
import { useMe } from "@/lib/use-me";

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function api<T = unknown>(url: string, body?: unknown, method?: string): Promise<T> {
  const res = await fetch(url, {
    method: method ?? (body === undefined ? "GET" : "POST"),
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || "Something went wrong", res.status, data.code);
  return data as T;
}

/**
 * Purchase helpers: `guard(run)` opens the sign-in modal for signed-out users and
 * resumes `run` after they sign in; `onError` routes common failures to the right UX.
 */
export function usePurchase() {
  const { data: me } = useMe();
  const openModal = useAuthStore((s) => s.openModal);
  const router = useRouter();

  return {
    me,
    guard(run: () => void) {
      if (!me) openModal(run);
      else run();
    },
    onError(e: unknown) {
      if (e instanceof ApiError && e.status === 401) {
        openModal();
      } else if (e instanceof ApiError && e.code === "insufficient_balance") {
        toast.error("Insufficient wallet balance", {
          action: { label: "Fund wallet", onClick: () => router.push("/wallet") },
        });
      } else {
        toast.error(e instanceof Error ? e.message : "Something went wrong");
      }
    },
  };
}
