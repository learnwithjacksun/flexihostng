"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import Select from "@/components/ui/select";
import TutorialsButton from "@/components/tutorials/tutorials-button";
import { BrandGlyph } from "@/components/ui/brand-icon";
import { Chip, ChipRow, SearchInput, Skeleton, fieldCls } from "@/components/ui/filters";
import { api, usePurchase } from "@/lib/api-client";
import { detectBrand, type Brand } from "@/lib/brands";
import { formatNaira } from "@/lib/money";

type Item = { id: string; name: string; per1000: number; min: number; max: number };
type Catalog = { categories: { name: string; items: Item[] }[] };
type Row = Item & { category: string; platform: string; type: string };

const TYPES: [label: string, re: RegExp][] = [
  ["Followers", /follower|subscriber|member|fan|friend/i],
  ["Likes", /like|reaction|heart|favorite/i],
  ["Views", /view|watch|impression|play|reach/i],
  ["Comments", /comment|reply/i],
  ["Shares", /share|repost|retweet|save/i],
];
const typeOf = (s: string) => TYPES.find(([, re]) => re.test(s))?.[0] ?? "Other";

const SORTS = [
  { value: "default", label: "Recommended" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "min", label: "Lowest minimum" },
];

export default function BoostingPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { guard, onError } = usePurchase();

  const { data, isPending } = useQuery({ queryKey: ["boosting"], queryFn: () => api<Catalog>("/api/boosting/services") });

  const [platform, setPlatform] = useState("");
  const [type, setType] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("default");
  const [maxPrice, setMaxPrice] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [link, setLink] = useState("");
  const [quantity, setQuantity] = useState<number | "">("");

  const { rows, brands } = useMemo(() => {
    const rows: Row[] = [];
    const brands = new Map<string, { brand?: Brand; label: string; count: number }>();
    for (const c of data?.categories ?? []) {
      const brand = detectBrand(c.name) ?? detectBrand(c.items[0]?.name ?? "");
      const key = brand?.key ?? "other";
      const entry = brands.get(key) ?? { brand, label: brand?.label ?? "Other", count: 0 };
      entry.count += c.items.length;
      brands.set(key, entry);
      for (const i of c.items) rows.push({ ...i, category: c.name, platform: key, type: typeOf(`${c.name} ${i.name}`) });
    }
    return { rows, brands: [...brands.entries()].sort((a, b) => b[1].count - a[1].count) };
  }, [data]);

  const brandOf = (key: string) => brands.find(([k]) => k === key)?.[1].brand;
  const service = rows.find((r) => r.id === serviceId);
  const serviceBrand = service ? brandOf(service.platform) : undefined;

  const typeCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rows) if (!platform || r.platform === platform) m.set(r.type, (m.get(r.type) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [rows, platform]);

  // Mobile replaces the two chip rows with dropdowns; "" is the "All" / "Any" choice.
  const platformOptions = useMemo(
    () => [
      { value: "", label: "All platforms", hint: String(rows.length) },
      ...brands.map(([key, b]) => ({ value: key, label: b.label, hint: String(b.count), icon: <BrandGlyph brand={b.brand} size={18} /> })),
    ],
    [rows.length, brands],
  );
  const typeOptions = useMemo(
    () => {
      const list = [{ value: "", label: "Any type" }, ...typeCounts.map(([t, n]) => ({ value: t, label: t, hint: String(n) }))];
      // Keep the chosen type selectable after switching to a platform that has none of it.
      if (type && !typeCounts.some(([t]) => t === type)) list.push({ value: type, label: type, hint: "0" });
      return list;
    },
    [typeCounts, type],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const cap = maxPrice ? Number(maxPrice) * 100 : Infinity;
    let out = rows.filter(
      (r) =>
        (!platform || r.platform === platform) &&
        (!type || r.type === type) &&
        r.per1000 <= cap &&
        (!q || `${r.name} ${r.category}`.toLowerCase().includes(q)),
    );
    if (sort === "price-asc") out = [...out].sort((a, b) => a.per1000 - b.per1000);
    else if (sort === "price-desc") out = [...out].sort((a, b) => b.per1000 - a.per1000);
    else if (sort === "min") out = [...out].sort((a, b) => a.min - b.min);
    return out;
  }, [rows, platform, type, search, sort, maxPrice]);

  // Keep the selected service in the options even if a filter would hide it.
  const options = useMemo(() => {
    const list = service && !filtered.some((r) => r.id === service.id) ? [service as Row, ...filtered] : filtered;
    return list.map((r) => ({
      value: r.id,
      label: r.name,
      description: `${r.category} · ${r.min.toLocaleString()}–${r.max.toLocaleString()} · ${formatNaira(r.per1000)}/1k`,
      icon: <BrandGlyph brand={brandOf(r.platform)} size={20} />,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered, service, brands]);

  const qty = typeof quantity === "number" ? quantity : 0;
  const price = service ? Math.ceil((service.per1000 * qty) / 1000) : 0;
  const qtyOk = !!service && qty >= service.min && qty <= service.max;
  const valid = qtyOk && link.trim().length > 3;
  const dirty = !!(platform || type || search || maxPrice || sort !== "default");

  function reset() {
    setPlatform("");
    setType("");
    setSearch("");
    setMaxPrice("");
    setSort("default");
  }

  function choose(id: string) {
    setServiceId(id);
    const r = rows.find((x) => x.id === id);
    if (r) setQuantity((q) => (q === "" || q < r.min || q > r.max ? r.min : q));
  }

  const buy = useMutation({
    mutationFn: () => api<{ orderId: string }>("/api/orders/boosting", { serviceId, link: link.trim(), quantity: qty }),
    onSuccess: (d) => {
      toast.success("Order placed");
      queryClient.invalidateQueries({ queryKey: ["me"] });
      router.push(`/orders/${d.orderId}`);
    },
    onError,
  });

  const presets = service ? [service.min, service.min * 5, service.min * 10, service.min * 50].filter((p) => p <= service.max) : [];

  return (
    <div className="min-w-0">
      <h1 className="text-3xl font-bold tracking-tight">Social media boosting</h1>
      <p className="mt-2 text-muted">Followers, likes, views and more, delivered to your link.</p>
      <TutorialsButton service="boosting" label="How to boost" className="mt-4" />

      {isPending && (
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-96" />
          <Skeleton className="h-96" />
        </div>
      )}
      {data && rows.length === 0 && (
        <p className="mt-10 rounded-2xl border border-border bg-surface p-6 text-muted">
          No boosting services are available yet. Please check back soon.
        </p>
      )}

      {rows.length > 0 && (
        <div className="mt-8 grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
          <section className="min-w-0 space-y-4 rounded-3xl border border-border p-4 sm:p-5">
            {/* Phones: compact dropdowns */}
            <div className="grid grid-cols-2 gap-3 sm:hidden">
              <Select searchable aria-label="Platform" options={platformOptions} value={platform} onChange={setPlatform} />
              <Select aria-label="Service type" options={typeOptions} value={type} onChange={setType} />
            </div>

            {/* Tablet and desktop: chip rows */}
            <div className="hidden space-y-4 sm:block">
              <ChipRow>
                <Chip active={platform === ""} onClick={() => setPlatform("")} count={rows.length}>
                  All
                </Chip>
                {brands.map(([key, b]) => (
                  <Chip key={key} active={platform === key} onClick={() => setPlatform(key)} count={b.count}>
                    <BrandGlyph brand={b.brand} size={14} />
                    {b.label}
                  </Chip>
                ))}
              </ChipRow>

              <ChipRow>
                <Chip active={type === ""} onClick={() => setType("")}>
                  Any type
                </Chip>
                {typeCounts.map(([t, n]) => (
                  <Chip key={t} active={type === t} onClick={() => setType(type === t ? "" : t)} count={n}>
                    {t}
                  </Chip>
                ))}
              </ChipRow>
            </div>

            <SearchInput value={search} onChange={setSearch} placeholder="Search services (e.g. followers, HQ)" />

            <div className="grid grid-cols-2 gap-3">
              <Select size="md" aria-label="Sort" options={SORTS} value={sort} onChange={setSort} />
              <input
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value.replace(/\D/g, ""))}
                inputMode="numeric"
                placeholder="Max ₦ per 1k"
                aria-label="Maximum price per 1000"
                className={fieldCls}
              />
            </div>

            <div className="border-t border-border pt-4">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium">Service</label>
                <span className="text-xs text-muted">
                  {filtered.length} available
                  {dirty && (
                    <>
                      {" · "}
                      <button type="button" onClick={reset} className="font-medium text-brand hover:underline">
                        Clear filters
                      </button>
                    </>
                  )}
                </span>
              </div>
              <div className="mt-2">
                <Select
                  searchable
                  size="lg"
                  options={options}
                  value={serviceId}
                  onChange={choose}
                  placeholder={filtered.length ? "Choose a service" : "No services match your filters"}
                  disabled={options.length === 0}
                />
              </div>
            </div>
          </section>

          <aside className="min-w-0 space-y-4 rounded-3xl border border-border bg-surface p-4 sm:p-5 lg:sticky lg:top-24">
            <div>
              <label htmlFor="link" className="text-sm font-medium">
                Link
              </label>
              <input
                id="link"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder={serviceBrand ? `Paste your ${serviceBrand.label} link` : "https://instagram.com/yourpage"}
                className="mt-2 w-full rounded-full border border-border bg-background px-5 py-3 text-[15px] outline-none focus:border-brand"
              />
            </div>

            <div>
              <label htmlFor="qty" className="text-sm font-medium">
                Quantity
              </label>
              <input
                id="qty"
                type="number"
                inputMode="numeric"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value === "" ? "" : Math.floor(Number(e.target.value)))}
                className="mt-2 w-full rounded-full border border-border bg-background px-5 py-3 text-[15px] outline-none focus:border-brand"
              />
              {presets.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {presets.map((p) => (
                    <button key={p} type="button" onClick={() => setQuantity(p)} className="rounded-full border border-border bg-background px-3 py-1 text-xs hover:border-muted">
                      {p.toLocaleString()}
                    </button>
                  ))}
                </div>
              )}
              {service && quantity !== "" && !qtyOk && (
                <p className="mt-2 px-2 text-xs text-red-500">
                  Enter between {service.min.toLocaleString()} and {service.max.toLocaleString()}
                </p>
              )}
            </div>

            <div className="rounded-2xl bg-background px-5 py-4">
              <span className="text-sm text-muted">Total</span>
              <p className="mt-0.5 text-2xl font-bold">{formatNaira(price)}</p>
              <p className="mt-0.5 text-xs text-muted">{service ? `${formatNaira(service.per1000)} per 1,000` : "— per 1,000"}</p>
            </div>

            <button
              type="button"
              disabled={!valid || buy.isPending}
              onClick={() => guard(() => buy.mutate())}
              className="w-full rounded-full bg-ink py-3.5 text-sm font-semibold text-ink-foreground disabled:opacity-50"
            >
              {buy.isPending ? "Placing order…" : "Buy now"}
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}
