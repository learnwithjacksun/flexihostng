"use client";

import { useEffect } from "react";
import { saveRefCode } from "@/lib/referral-code";

/** Remembers the code from a referral link (?ref=CODE) for sign-up, then tidies the address bar. */
export default function ReferralCapture() {
  useEffect(() => {
    const url = new URL(window.location.href);
    const ref = url.searchParams.get("ref");
    if (!ref) return;
    saveRefCode(ref);
    url.searchParams.delete("ref");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }, []);
  return null;
}
