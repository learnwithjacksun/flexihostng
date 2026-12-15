"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import Select from "@/components/ui/select";
import TutorialsButton from "@/components/tutorials/tutorials-button";
import { BrandGlyph, BrandTile } from "@/components/ui/brand-icon";
import { Chip, ChipRow, EmptyState, SearchInput, Skeleton, Toggle, fieldCls, useDebounced } from "@/components/ui/filters";
import { api, usePurchase } from "@/lib/api-client";
import { detectBrand } from "@/lib/brands";
import { formatNaira } from "@/lib/money";

type Listing = { slug: string; title: string; stock: number; description: string | null; price: number };
type Resp = {
  categories: { id: string; name: string }[];
  items: Listing[];
  page: number;
  lastPage: number;
};

const SORTS = [
  { value: "default", label: "Recommended" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "stock", label: "Most in stock" },
  { value: "name", label: "Name A–Z" },
];

function StockBadge({ stock }: { stock: number }) {
  const [text, cls] =
    stock <= 0
      ? ["Sold out", "bg-red-500/10 text-red-500"]
      : stock < 10
        ? [`Only ${stock} left`, "bg-amber-500/10 text-amber-600 dark:text-amber-400"]
        : [`${stock} in stock`, "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"];
  return <span className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${cls}`}>{text}</span>;
}

function ListingCard({ item, onBuy, pending }: { item: Listing; onBuy: (qty: number) => void; pending: boolean }) {
  const [qty, setQty] = useState(1);
  const soldOut = item.stock <= 0;
  const max = Math.max(1, Math.min(item.stock, 100));
  const brand = detectBrand(`${item.title} ${item.description ?? ""}`);
  return (
    <div className="flex flex-col rounded-3xl border border-border bg-surface p-5 transition hover:border-muted">
      <div className="flex items-start justify-between gap-3">
        <BrandTile brand={brand} />
        <StockBadge stock={item.stock} />
      </div>
      <h3 className="mt-4 text-[15px] font-semibold leading-snug">{item.title}</h3>
      {item.description && <p className="mt-1 line-clamp-2 text-xs text-muted">{item.description}</p>}
      <p className="mt-4 text-xl font-bold">{formatNaira(item.price)}</p>
      <div className="mt-auto flex items-center gap-2 pt-4">
        <div className="flex items-center rounded-full border border-border bg-background">
          <button type="button" aria-label="Decrease" disabled={qty <= 1} onClick={() => setQty((q) => q - 1)} className="h-9 w-9 text-lg text-muted disabled:opacity-30">
            −
          </button>
          <span className="w-6 text-center text-sm tabular-nums">{qty}</span>
          <button type="button" aria-label="Increase" disabled={qty >= max} onClick={() => setQty((q) => q + 1)} className="h-9 w-9 text-lg text-muted disabled:opacity-30">
            +
          </button>
        </div>
        <button
          type="button"
          disabled={soldOut || pending || qty > item.stock}
          onClick={() => onBuy(qty)}
          className="flex-1 rounded-full bg-ink py-2.5 text-sm font-semibold text-ink-foreground transition disabled:opacity-50"
        >
          Buy {formatNaira(item.price * qty)}
        </button>
      </div>
    </div>
  );
}

export default function AccountsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { guard, onError } = usePurchase();
  const [search, setSearch] = useState("");
  const query = useDebounced(search.trim());
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const [inStock, setInStock] = useState(false);
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [sort, setSort] = useState("default");

  const { data, isPending, error, isFetching } = useQuery({
    queryKey: ["accounts", query, category, page],
    queryFn: () =>
      api<Resp>(`/api/accounts/listings?search=${encodeURIComponent(query)}&category=${category}&page=${page}`),
    retry: false,
    placeholderData: (prev) => prev,
  });

  const buy = useMutation({
    mutationFn: (v: { slug: string; quantity: number }) => api<{ orderId: string }>("/api/orders/accounts", v),
    onSuccess: (d) => {
      toast.success("Purchase complete");
      queryClient.invalidateQueries({ queryKey: ["me"] });
      router.push(`/orders/${d.orderId}`);
    },
    onError,
  });

  const items = useMemo(() => {
    if (!data) return [];
    const lo = min ? Number(min) * 100 : 0;
    const hi = max ? Number(max) * 100 : Infinity;
    let out = data.items.filter((i) => (!inStock || i.stock > 0) && i.price >= lo && i.price <= hi);
    if (sort === "price-asc") out = [...out].sort((a, b) => a.price - b.price);
    else if (sort === "price-desc") out = [...out].sort((a, b) => b.price - a.price);
    else if (sort === "stock") out = [...out].sort((a, b) => b.stock - a.stock);
    else if (sort === "name") out = [...out].sort((a, b) => a.title.localeCompare(b.title));
    return out;
  }, [data, inStock, min, max, sort]);

  // Mobile shows a dropdown instead of the category chips; "" means all categories.
  const categoryOptions = useMemo(
    () => [
      { value: "", label: "All categories" },
      ...(data?.categories ?? []).map((c) => ({ value: c.id, label: c.name, icon: <BrandGlyph brand={detectBrand(c.name)} size={18} /> })),
    ],
    [data?.categories],
  );
  function chooseCategory(id: string) {
    setCategory(id);
    setPage(1);
  }

  const dirty = !!(search || category || inStock || min || max || sort !== "default");
  function reset() {
    setSearch("");
    setCategory("");
    setInStock(false);
    setMin("");
    setMax("");
    setSort("default");
    setPage(1);
  }

  return (
    <div>
      <h1 className="text-3xl font-bold tracking-tight">Social media accounts</h1>
      <p className="mt-2 text-muted">Verified accounts delivered instantly after purchase.</p>
      <TutorialsButton service="accounts" label="How to buy an account" className="mt-4" />

      <div className="mt-6 space-y-4 rounded-3xl border border-border p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <SearchInput
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search accounts (e.g. Instagram aged)"
            className="lg:flex-1"
          />
          {/* Phones: category + sort side by side. From sm up the wrapper disappears (display: contents). */}
          <div className="grid grid-cols-2 gap-3 sm:contents">
            <Select
              searchable
              size="md"
              className="sm:hidden"
              aria-label="Category"
              options={categoryOptions}
              value={category}
              onChange={chooseCategory}
              disabled={categoryOptions.length < 2}
            />
            <Select size="md" className="lg:w-56" aria-label="Sort" options={SORTS} value={sort} onChange={setSort} />
          </div>
        </div>

        {data && data.categories.length > 0 && (
          <div className="hidden sm:block">
            <ChipRow>
              <Chip
                active={category === ""}
                onClick={() => {
                  setCategory("");
                  setPage(1);
                }}
              >
                All
              </Chip>
              {data.categories.map((c) => (
                <Chip
                  key={c.id}
                  active={category === c.id}
                  onClick={() => {
                    setCategory(c.id);
                    setPage(1);
                  }}
                >
                  <BrandGlyph brand={detectBrand(c.name)} size={14} />
                  {c.name}
                </Chip>
              ))}
            </ChipRow>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-border pt-4">
          <Toggle on={inStock} onChange={setInStock} label="In stock only" />
          <div className="flex items-center gap-2 text-[13px] text-muted">
            Price ₦
            <input value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder="Min" aria-label="Minimum price" className={`${fieldCls} !w-24 !py-1.5`} />
            –
            <input value={max} onChange={(e) => setMax(e.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder="Max" aria-label="Maximum price" className={`${fieldCls} !w-24 !py-1.5`} />
          </div>
          <div className="ml-auto flex items-center gap-3 text-[13px] text-muted">
            {data && (
              <span>
                {items.length} result{items.length === 1 ? "" : "s"}
                {isFetching ? "…" : ""}
              </span>
            )}
            {dirty && (
              <button type="button" onClick={reset} className="font-medium text-brand hover:underline">
                Clear all
              </button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <p className="mt-10 rounded-2xl border border-border bg-surface p-6 text-muted">
          Accounts are unavailable right now. Please try again later.
        </p>
      )}

      {isPending && (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-56" />
          ))}
        </div>
      )}

      {data && items.length === 0 && (
        <div className="mt-8">
          <EmptyState title="No accounts match your filters" onReset={dirty ? reset : undefined} />
        </div>
      )}

      <div className={`mt-8 grid gap-5 transition-opacity sm:grid-cols-2 lg:grid-cols-3 ${isFetching ? "opacity-60" : ""}`}>
        {items.map((item) => (
          <ListingCard
            key={item.slug}
            item={item}
            pending={buy.isPending}
            onBuy={(quantity) => guard(() => buy.mutate({ slug: item.slug, quantity }))}
          />
        ))}
      </div>

      {data && data.lastPage > 1 && (
        <div className="mt-8 flex items-center justify-between text-sm">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-full border border-border px-4 py-2 disabled:opacity-40">
            Previous
          </button>
          <span className="text-muted">
            Page {data.page} of {data.lastPage}
          </span>
          <button type="button" disabled={page >= data.lastPage} onClick={() => setPage((p) => p + 1)} className="rounded-full border border-border px-4 py-2 disabled:opacity-40">
            Next
          </button>
        </div>
      )}
    </div>
  );
}
