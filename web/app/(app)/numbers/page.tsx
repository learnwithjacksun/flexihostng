"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Select from "@/components/ui/select";
import { api, usePurchase } from "@/lib/api-client";
import { formatNaira } from "@/lib/money";

type Options = { services: { code: string; name: string }[]; countries: { id: string; name: string }[] };

export default function NumbersPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { guard, onError } = usePurchase();

  const { data, isPending, error } = useQuery({
    queryKey: ["numbers-options"],
    queryFn: () => api<Options>("/api/numbers/options"),
    staleTime: 5 * 60_000,
  });

  const [service, setService] = useState("");
  const [country, setCountry] = useState("");

  const quote = useQuery({
    queryKey: ["numbers-price", service, country],
    queryFn: () => api<{ price: number; count: number }>(`/api/numbers/price?service=${encodeURIComponent(service)}&country=${encodeURIComponent(country)}`),
    enabled: !!service && !!country,
    retry: false,
  });

  const buy = useMutation({
    mutationFn: () =>
      api<{ orderId: string }>("/api/orders/numbers", {
        service,
        country,
        serviceName: data?.services.find((s) => s.code === service)?.name,
        countryName: data?.countries.find((c) => c.id === country)?.name,
      }),
    onSuccess: (d) => {
      queryClient.invalidateQueries({ queryKey: ["me"] });
      router.push(`/orders/${d.orderId}`);
    },
    onError,
  });

  const available = !!quote.data && quote.data.count > 0;

  return (
    <div className="max-w-xl">
      <h1 className="text-3xl font-bold tracking-tight">Virtual numbers</h1>
      <p className="mt-2 text-muted">Get a number to receive SMS and OTP codes for verification.</p>

      {isPending && <p className="mt-10 text-muted">Loading…</p>}
      {error && (
        <p className="mt-10 rounded-2xl border border-border bg-surface p-6 text-muted">
          Virtual numbers are unavailable right now. Please try again later.
        </p>
      )}

      {data && (
        <div className="mt-8 space-y-5">
          <div>
            <label className="text-sm font-medium">Service</label>
            <div className="mt-2">
              <Select
                searchable
                size="lg"
                options={data.services.map((s) => ({ value: s.code, label: s.name }))}
                value={service}
                onChange={setService}
                placeholder="Search a service (e.g. WhatsApp)"
              />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium">Country</label>
            <div className="mt-2">
              <Select
                searchable
                size="lg"
                options={data.countries.map((c) => ({ value: c.id, label: c.name }))}
                value={country}
                onChange={setCountry}
                placeholder="Search a country"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface px-5 py-4">
            {!service || !country ? (
              <p className="text-sm text-muted">Choose a service and country to see the price.</p>
            ) : quote.isPending ? (
              <p className="text-sm text-muted">Checking price…</p>
            ) : quote.error ? (
              <p className="text-sm text-red-500">{(quote.error as Error).message}</p>
            ) : (
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted">{available ? `${quote.data!.count} available` : "Out of stock"}</span>
                <span className="text-xl font-bold">{available ? formatNaira(quote.data!.price) : "-"}</span>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={!available || buy.isPending}
            onClick={() => guard(() => buy.mutate())}
            className="w-full rounded-full bg-ink py-3.5 text-sm font-semibold text-ink-foreground disabled:opacity-50"
          >
            {buy.isPending ? "Getting your number…" : "Get number"}
          </button>
          <p className="px-2 text-xs text-muted">
            You&apos;re only charged if a number is assigned. If no code arrives, cancel for a full refund.
          </p>
        </div>
      )}
    </div>
  );
}
