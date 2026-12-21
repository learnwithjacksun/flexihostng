"use client";

import { useQuery } from "@tanstack/react-query";

export type Me = {
  email: string;
  phone: string | null;
  balance: number; // kobo
  role: "user" | "admin";
  /** A bonus from an influencer's code, usable once they've spent or deposited the target (kobo). */
  lockedBonus?: { kobo: number; targetKobo: number; progressKobo: number; basis: "spend" | "topup" } | null;
};

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      const res = await fetch("/api/auth/me");
      return ((await res.json()) as { user: Me | null }).user;
    },
  });
}
