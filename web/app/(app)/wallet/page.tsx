"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import RequireAuth from "@/components/require-auth";
import TutorialsButton from "@/components/tutorials/tutorials-button";
import { useAuthStore } from "@/lib/auth-store";
import { formatNaira } from "@/lib/money";
import type { Me } from "@/lib/use-me";

type GatewayInfo = { id: string; label: string; available: boolean };
type GatewaysResponse = { gateways: GatewayInfo[]; min: number; max: number };

const presets = [1000, 2000, 5000, 10000];

/** Handles the redirect back from a payment gateway: verifies the reference once. */
function ReturnHandler() {
  const params = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const handled = useRef(false);

  const ref = params.get("ref") || params.get("reference") || params.get("trxref");

  useEffect(() => {
    if (!ref || handled.current) return;
    handled.current = true;

    (async () => {
      try {
        // A webhook can land a moment after the redirect, so poll briefly.
        for (let i = 0; i < 6; i++) {
          const res = await fetch("/api/wallet/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ reference: ref }),
          });
          const data = await res.json().catch(() => ({}));
          if (data.status === "success") {
            toast.success("Payment received. Your wallet has been funded.");
            break;
          }
          if (data.status === "failed") {
            toast.error("Payment was not completed.");
            break;
          }
          if (i === 5) toast.info("We're still confirming your payment. Check Transactions shortly.");
          else await new Promise((r) => setTimeout(r, 2500));
        }
      } finally {
        queryClient.invalidateQueries({ queryKey: ["me"] });
        queryClient.invalidateQueries({ queryKey: ["transactions"] });
        router.replace("/wallet");
      }
    })();
  }, [ref, router, queryClient]);

  return null;
}

function WalletView({ me }: { me: Me }) {
  const openPhone = useAuthStore((s) => s.openPhone);
  const [amount, setAmount] = useState<number | "">(2000);
  const [gateway, setGateway] = useState<string>("");

  const { data: info } = useQuery({
    queryKey: ["gateways"],
    queryFn: async () => (await fetch("/api/wallet/topup")).json() as Promise<GatewaysResponse>,
  });

  const selected = gateway || info?.gateways.find((g) => g.available)?.id || "";

  const topup = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/wallet/topup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: Number(amount), gateway: selected }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw Object.assign(new Error(data.error || "Could not start payment"), { code: data.code });
      return data as { checkoutUrl: string };
    },
    onSuccess: (d) => {
      window.location.href = d.checkoutUrl;
    },
    onError: (e: Error & { code?: string }) => {
      if (e.code === "phone_required") {
        toast.info("Add your phone number first");
        openPhone();
      } else toast.error(e.message);
    },
  });

  const min = info?.min ?? 500;
  const valid = typeof amount === "number" && amount >= min && !!selected;

  return (
    <div className="max-w-xl">
      <h1 className="text-3xl font-bold tracking-tight">Fund wallet</h1>
      <p className="mt-2 text-muted">Top up once, then buy anything on Flexihost from your balance.</p>
      <TutorialsButton service="wallet" label="How to fund your wallet" className="mt-4" />

      <div className="mt-6 rounded-3xl border border-border bg-surface p-6">
        <p className="text-sm text-muted">Current balance</p>
        <p className="mt-1 text-3xl font-bold">{formatNaira(me.balance)}</p>
      </div>

      <div className="mt-8">
        <label htmlFor="amount" className="text-sm font-medium">
          Amount (₦)
        </label>
        <input
          id="amount"
          type="number"
          inputMode="numeric"
          min={min}
          value={amount}
          onChange={(e) => setAmount(e.target.value === "" ? "" : Math.floor(Number(e.target.value)))}
          className="mt-2 w-full rounded-full border border-border bg-surface px-5 py-3 text-[15px] outline-none focus:border-brand"
        />
        <div className="mt-3 flex flex-wrap gap-2">
          {presets.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setAmount(p)}
              className={`rounded-full border px-4 py-1.5 text-sm font-medium ${
                amount === p ? "border-ink bg-ink text-ink-foreground" : "border-border bg-surface"
              }`}
            >
              ₦{p.toLocaleString()}
            </button>
          ))}
        </div>
        {typeof amount === "number" && amount < min && (
          <p className="mt-2 px-2 text-xs text-red-500">Minimum top-up is ₦{min.toLocaleString()}</p>
        )}
      </div>

      <div className="mt-8">
        <p className="text-sm font-medium">Pay with</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {(info?.gateways ?? []).map((g) => (
            <button
              key={g.id}
              type="button"
              disabled={!g.available}
              onClick={() => setGateway(g.id)}
              className={`rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                selected === g.id ? "border-brand bg-brand/10" : "border-border bg-surface"
              }`}
            >
              {g.label}
              {!g.available && <span className="block text-xs font-normal text-muted">Unavailable</span>}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        disabled={!valid || topup.isPending}
        onClick={() => topup.mutate()}
        className="mt-8 w-full rounded-full bg-ink py-3.5 text-sm font-semibold text-ink-foreground disabled:opacity-50"
      >
        {topup.isPending ? "Redirecting…" : `Pay ${typeof amount === "number" ? `₦${amount.toLocaleString()}` : ""}`}
      </button>
    </div>
  );
}

export default function WalletPage() {
  return (
    <>
      <Suspense>
        <ReturnHandler />
      </Suspense>
      <RequireAuth>{(me) => <WalletView me={me} />}</RequireAuth>
    </>
  );
}
