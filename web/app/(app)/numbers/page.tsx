"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Select from "@/components/ui/select";
import TutorialsButton from "@/components/tutorials/tutorials-button";
import Flag from "@/components/ui/flag";
import { BrandTile } from "@/components/ui/brand-icon";
import { Skeleton } from "@/components/ui/filters";
import { api, usePurchase } from "@/lib/api-client";
import { formatNaira } from "@/lib/money";
import { useNumberOptions } from "@/lib/use-number-options";

export default function NumbersPage() {
  // useSearchParams needs a Suspense boundary so the rest of the route can still prerender.
  return (
    <Suspense fallback={<NumbersSkeleton />}>
      <NumbersForm />
    </Suspense>
  );
}

function NumbersSkeleton() {
  return (
    <div className="max-w-2xl">
      <div className="h-9 w-56 animate-pulse rounded-full bg-surface" />
      <div className="mt-8 space-y-4">
        <Skeleton className="h-14" />
        <Skeleton className="h-14" />
        <Skeleton className="h-28" />
      </div>
    </div>
  );
}

function NumbersForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { guard, onError } = usePurchase();
  const params = useSearchParams();

  const { data, isPending, error, services, countries, serviceOptions, countryOptions } = useNumberOptions();

  // Deep links from the landing page price checker: /numbers?service=wa&country=187
  const [service, setService] = useState(() => params.get("service") ?? "");
  const [country, setCountry] = useState(() => params.get("country") ?? "");


  const selService = services.find((s) => s.code === service);
  const selCountry = countries.find((c) => c.id === country);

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
        serviceName: selService?.name,
        countryName: selCountry?.name,
      }),
    onSuccess: (d) => {
      queryClient.invalidateQueries({ queryKey: ["me"] });
      router.push(`/orders/${d.orderId}`);
    },
    onError,
  });

  const available = !!quote.data && quote.data.count > 0;

  return (
    <div className="max-w-2xl">
      <h1 className="text-3xl font-bold tracking-tight">Foreign Numbers</h1>
      <p className="mt-2 text-muted">Get a number to receive SMS and OTP codes for verification.</p>
      <TutorialsButton service="numbers" label="How to get a number" className="mt-4" />

      {isPending && (
        <div className="mt-8 space-y-4">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
          <Skeleton className="h-28" />
        </div>
      )}
      {error && (
        <p className="mt-10 rounded-2xl border border-border bg-surface p-6 text-muted">
          Foreign numbers are unavailable right now. Please try again later.
        </p>
      )}

      {data && (
        <div className="mt-8 space-y-6">
          <div>
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium">1. Service</label>
              {service && (
                <button type="button" onClick={() => setService("")} className="text-xs text-muted hover:text-foreground">
                  Clear
                </button>
              )}
            </div>
            <div className="mt-2">
              <Select searchable size="lg" options={serviceOptions} value={service} onChange={setService} placeholder="Search a service (e.g. WhatsApp)" />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium">2. Country</label>
              {country && (
                <button type="button" onClick={() => setCountry("")} className="text-xs text-muted hover:text-foreground">
                  Clear
                </button>
              )}
            </div>
            <div className="mt-2">
              <Select searchable size="lg" options={countryOptions} value={country} onChange={setCountry} placeholder="Search a country" />
            </div>
          </div>

          <div className="rounded-3xl border border-border bg-surface p-5">
            {!service || !country ? (
              <p className="text-sm text-muted">Choose a service and country to see the price.</p>
            ) : (
              <div className="flex items-center gap-4">
                <div className="relative">
                  <BrandTile brand={selService?.brand} size={48} />
                  <span className="absolute -bottom-1.5 -right-1.5 rounded-[5px] ring-2 ring-surface">
                    <Flag iso={selCountry?.iso} name={selCountry?.name} width={22} />
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{selService?.name}</p>
                  <p className="truncate text-xs text-muted">{selCountry?.name}</p>
                </div>
                {quote.isPending ? (
                  <Skeleton className="h-10 w-24 !rounded-2xl" />
                ) : quote.error ? (
                  <p className="max-w-40 text-right text-xs text-red-500">{(quote.error as Error).message}</p>
                ) : (
                  <div className="text-right">
                    <p className="text-xl font-bold">{available ? formatNaira(quote.data!.price) : "—"}</p>
                    <p className={`text-xs font-medium ${available ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"}`}>
                      {available ? `${quote.data!.count.toLocaleString()} available` : "Out of stock"}
                    </p>
                  </div>
                )}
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
            You&apos;re only charged if a number is assigned. Each number is valid for 20 minutes: if no code arrives in
            time, you&apos;re refunded automatically, or you can cancel earlier for a full refund.
          </p>
        </div>
      )}
    </div>
  );
}
