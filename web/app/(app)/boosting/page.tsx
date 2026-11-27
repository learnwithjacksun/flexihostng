"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import Select from "@/components/ui/select";
import { BrandGlyph, BrandTile } from "@/components/ui/brand-icon";
import { Chip, ChipRow, EmptyState, SearchInput, Skeleton, fieldCls } from "@/components/ui/filters";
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

const PAGE_SIZE = 40;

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
  const [shown, setShown] = useState(PAGE_SIZE);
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

  const service = rows.find((r) => r.id === serviceId);
  const serviceBrand = service ? brands.find(([k]) => k === service.platform)?.[1].brand : undefined;

  const typeCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rows) if (!platform || r.platform === platform) m.set(r.type, (m.get(r.type) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [rows, platform]);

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
    setShown(PAGE_SIZE);
  }
  const tweak = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setShown(PAGE_SIZE);
  };

  function choose(r: Row) {
    setServiceId(r.id);
    setQuantity((q) => (q === "" || q < r.min || q > r.max ? r.min : q));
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
    <div>
      <h1 className="text-3xl font-bold tracking-tight">Social media boosting</h1>
      <p className="mt-2 text-muted">Followers, likes, views and more, delivered to your link.</p>

      {isPending && (
        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_380px]">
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
        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1fr_380px]">
          <section className="min-w-0 space-y-4">
            <div className="space-y-4 rounded-3xl border border-border p-4 sm:p-5">
              <ChipRow>
                <Chip active={platform === ""} onClick={() => tweak(setPlatform)("")} count={rows.length}>
                  All
                </Chip>
                {brands.map(([key, b]) => (
                  <Chip key={key} active={platform === key} onClick={() => tweak(setPlatform)(key)} count={b.count}>
                    <BrandGlyph brand={b.brand} size={14} />
                    {b.label}
                  </Chip>
                ))}
              </ChipRow>

              <div className="flex flex-col gap-3 sm:flex-row">
                <SearchInput value={search} onChange={tweak(setSearch)} placeholder="Search services (e.g. followers, HQ)" className="sm:flex-1" />
                <Select size="md" className="sm:w-52" aria-label="Sort" options={SORTS} value={sort} onChange={tweak(setSort)} />
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
                <Chip active={type === ""} onClick={() => tweak(setType)("")}>
                  Any type
                </Chip>
                {typeCounts.map(([t, n]) => (
                  <Chip key={t} active={type === t} onClick={() => tweak(setType)(type === t ? "" : t)} count={n}>
                    {t}
                  </Chip>
                ))}
                <div className="ml-auto flex items-center gap-2 text-[13px] text-muted">
                  Max ₦/1k
                  <input
                    value={maxPrice}
                    onChange={(e) => tweak(setMaxPrice)(e.target.value.replace(/\D/g, ""))}
                    inputMode="numeric"
                    placeholder="Any"
                    aria-label="Maximum price per 1000"
                    className={`${fieldCls} !w-24 !py-1.5`}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between px-1 text-[13px] text-muted">
              <span>
                {filtered.length} service{filtered.length === 1 ? "" : "s"}
              </span>
              {dirty && (
                <button type="button" onClick={reset} className="font-medium text-brand hover:underline">
                  Clear all
                </button>
              )}
            </div>

            {filtered.length === 0 ? (
              <EmptyState title="No services match your filters" onReset={dirty ? reset : undefined} />
            ) : (
              <ul className="space-y-2.5" role="listbox" aria-label="Services">
                {filtered.slice(0, shown).map((r) => {
                  const b = brands.find(([k]) => k === r.platform)?.[1].brand;
                  const on = r.id === serviceId;
                  return (
                    <li key={r.id}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={on}
                        onClick={() => choose(r)}
                        className={`flex w-full items-center gap-3.5 rounded-2xl border p-3.5 text-left transition ${
                          on ? "border-brand bg-brand/5" : "border-border bg-surface hover:border-muted"
                        }`}
                      >
                        <BrandTile brand={b} size={38} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{r.name}</span>
                          <span className="mt-0.5 block truncate text-xs text-muted">
                            {r.category} · {r.min.toLocaleString()}–{r.max.toLocaleString()}
                          </span>
                        </span>
                        <span className="shrink-0 text-right">
                          <span className="block text-sm font-bold">{formatNaira(r.per1000)}</span>
                          <span className="block text-[11px] text-muted">per 1,000</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {filtered.length > shown && (
              <button
                type="button"
                onClick={() => setShown((s) => s + PAGE_SIZE)}
                className="mx-auto block rounded-full border border-border px-5 py-2 text-sm font-medium hover:border-muted"
              >
                Show more ({filtered.length - shown})
              </button>
            )}
          </section>

          <aside className="space-y-4 rounded-3xl border border-border bg-surface p-5 lg:sticky lg:top-24">
            <h2 className="text-sm font-semibold">Your order</h2>
            {service ? (
              <div className="flex items-center gap-3 rounded-2xl bg-background p-3">
                <BrandTile brand={serviceBrand} size={36} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{service.name}</p>
                  <p className="text-xs text-muted">
                    {formatNaira(service.per1000)} per 1,000 · {service.min.toLocaleString()}–{service.max.toLocaleString()}
                  </p>
                </div>
              </div>
            ) : (
              <p className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted">Pick a service from the list.</p>
            )}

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

            <div className="flex items-center justify-between rounded-2xl bg-background px-5 py-4">
              <span className="text-sm text-muted">Total</span>
              <span className="text-xl font-bold">{formatNaira(price)}</span>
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
