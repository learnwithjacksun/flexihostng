"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { BrandGlyph } from "@/components/ui/brand-icon";
import Flag from "@/components/ui/flag";
import { api } from "@/lib/api-client";
import { POPULAR_SERVICES, detectBrand } from "@/lib/brands";
import { isoFor } from "@/lib/countries";

type Options = { services: { code: string; name: string }[]; countries: { id: string; name: string }[] };

export const POPULAR_COUNTRIES = ["US", "GB", "NG", "IN", "CA", "DE", "FR", "ZA", "GH", "KE", "BR", "ID"];

/**
 * Virtual-number services and countries from `/api/numbers/options`, with brand logos and flags,
 * popular ones first, plus ready-made options for `<Select>`.
 */
export function useNumberOptions({ enabled = true }: { enabled?: boolean } = {}) {
  const query = useQuery({
    queryKey: ["numbers-options"],
    queryFn: () => api<Options>("/api/numbers/options"),
    staleTime: 5 * 60_000,
    enabled,
  });
  const { data } = query;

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

  return { ...query, services, countries, serviceOptions, countryOptions };
}
