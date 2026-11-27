"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Select from "@/components/ui/select";
import Flag from "@/components/ui/flag";
import { BrandGlyph, BrandTile } from "@/components/ui/brand-icon";
import { Chip, ChipRow, Skeleton } from "@/components/ui/filters";
import { api, usePurchase } from "@/lib/api-client";
import { POPULAR_SERVICES, detectBrand } from "@/lib/brands";
import { isoFor } from "@/lib/countries";
import { formatNaira } from "@/lib/money";

type Options = { services: { code: string; name: string }[]; countries: { id: string; name: string }[] };

const POPULAR_COUNTRIES = ["US", "GB", "NG", "IN", "CA", "DE", "FR", "ZA", "GH", "KE", "BR", "ID"];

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

  // Services with brand logos; popular ones float to the top.
  const services = useMemo(() => {
    const list = (data?.services ?? []).map((s) => {
      const brand = detectBrand(s.name);
      const rank = brand ? POPULAR_SERVICES.indexOf(brand.key) : -1;
      return { ...s, brand, rank: rank === -1 ? 99 : rank };
    });
    return list.sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name));
  }, [data]);

  const countries = useMemo(() => {
    const list = (data?.countries ?? []).map((c) => {
      const iso = isoFor(c.name);
      const rank = iso ? POPULAR_COUNTRIES.indexOf(iso) : -1;
      return { ...c, iso, rank: rank === -1 ? 99 : rank };
    });
    return list.sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name));
  }, [data]);

  const serviceOptions = useMemo(
    () => services.map((s) => ({ value: s.code, label: s.name, icon: <BrandGlyph brand={s.brand} size={18} /> })),
    [services],
  );
  const countryOptions = useMemo(
    () =>
      countries.map((c) => ({
        value: c.id,
        label: c.name,
        icon: <Flag iso={c.iso} name={c.name} />,
      })),
    [countries],
  );
  const quickServices = services.filter((s) => s.brand && s.rank < 99).slice(0, 8);
  const quickCountries = countries.filter((c) => c.rank < 99).slice(0, 8);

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
      <h1 className="text-3xl font-bold tracking-tight">Virtual numbers</h1>
      <p className="mt-2 text-muted">Get a number to receive SMS and OTP codes for verification.</p>

      {isPending && (
        <div className="mt-8 space-y-4">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
          <Skeleton className="h-28" />
        </div>
      )}
      {error && (
        <p className="mt-10 rounded-2xl border border-border bg-surface p-6 text-muted">
          Virtual numbers are unavailable right now. Please try again later.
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
            <div className="mt-3">
              <ChipRow>
                {quickServices.map((s) => (
                  <Chip key={s.code} active={service === s.code} onClick={() => setService(s.code)}>
                    <BrandGlyph brand={s.brand} size={14} />
                    {s.brand?.label ?? s.name}
                  </Chip>
                ))}
              </ChipRow>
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
            <div className="mt-3">
              <ChipRow>
                {quickCountries.map((c) => (
                  <Chip key={c.id} active={country === c.id} onClick={() => setCountry(c.id)}>
                    <Flag iso={c.iso} name={c.name} width={18} />
                    {c.name}
                  </Chip>
                ))}
              </ChipRow>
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
            You&apos;re only charged if a number is assigned. If no code arrives, cancel for a full refund.
          </p>
        </div>
      )}
    </div>
  );
}
