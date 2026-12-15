"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import Select from "@/components/ui/select";
import Flag from "@/components/ui/flag";
import { BrandTile } from "@/components/ui/brand-icon";
import { Skeleton } from "@/components/ui/filters";
import { api } from "@/lib/api-client";
import { formatNaira } from "@/lib/money";
import { useNumberOptions } from "@/lib/use-number-options";

/** Pick a service and country, see today's price and stock from the public price endpoint. */
export default function PriceCheckerCard() {
  const { isPending, error, services, countries, serviceOptions, countryOptions } = useNumberOptions();
  const [service, setService] = useState("");
  const [country, setCountry] = useState("");

  const selService = services.find((s) => s.code === service);
  const selCountry = countries.find((c) => c.id === country);

  // Same query key as the /numbers page, so the quote is reused there.
  const quote = useQuery({
    queryKey: ["numbers-price", service, country],
    queryFn: () =>
      api<{ price: number; count: number }>(
        `/api/numbers/price?service=${encodeURIComponent(service)}&country=${encodeURIComponent(country)}`,
      ),
    enabled: !!service && !!country,
    retry: false,
  });
  const available = !!quote.data && quote.data.count > 0;
  const buyHref = `/numbers?service=${encodeURIComponent(service)}&country=${encodeURIComponent(country)}`;

  if (isPending) return <PriceCheckerSkeleton />;
  if (error) {
    return (
      <div className="rounded-[28px] border border-border bg-background p-8 text-center text-muted">
        Live prices are unavailable right now. You can still browse numbers on the{" "}
        <Link href="/numbers" className="font-semibold text-brand underline-offset-4 hover:underline">
          foreign numbers page
        </Link>
        .
      </div>
    );
  }

  return (
    <div className="min-w-0 rounded-[28px] border border-border bg-background p-6 shadow-[0_30px_60px_-30px_rgb(110_0_179/0.35)] sm:p-8">
      <label className="text-sm font-medium">1. App or service</label>
      <div className="mt-2">
        <Select searchable size="lg" options={serviceOptions} value={service} onChange={setService} placeholder="Search a service (e.g. WhatsApp)" aria-label="Service" />
      </div>

      <label className="mt-6 block text-sm font-medium">2. Country</label>
      <div className="mt-2">
        <Select searchable size="lg" options={countryOptions} value={country} onChange={setCountry} placeholder="Search a country" aria-label="Country" />
      </div>

      <div className="mt-6 rounded-3xl bg-surface p-5" aria-live="polite">
        {!service || !country ? (
          <p className="text-sm text-muted">Choose a service and a country to see the price.</p>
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

      {available ? (
        <Link
          href={buyHref}
          className="group mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-brand py-3.5 text-sm font-semibold text-brand-foreground transition hover:brightness-110"
        >
          Get this number
          <HugeiconsIcon icon={ArrowRight01Icon} size={18} className="transition-transform group-hover:translate-x-0.5" />
        </Link>
      ) : (
        <span className="mt-5 flex w-full cursor-not-allowed items-center justify-center rounded-full bg-brand py-3.5 text-sm font-semibold text-brand-foreground opacity-50">
          Get this number
        </span>
      )}
    </div>
  );
}

export function PriceCheckerSkeleton() {
  return (
    <div className="space-y-4 rounded-[28px] border border-border bg-background p-6 sm:p-8" aria-busy>
      <Skeleton className="h-5 w-32 !rounded-full" />
      <Skeleton className="h-14" />
      <Skeleton className="h-5 w-24 !rounded-full" />
      <Skeleton className="h-14" />
      <Skeleton className="h-24" />
      <Skeleton className="h-12 !rounded-full" />
    </div>
  );
}
