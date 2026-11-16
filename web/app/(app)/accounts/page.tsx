"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, usePurchase } from "@/lib/api-client";
import { formatNaira } from "@/lib/money";

type Listing = { slug: string; title: string; stock: number; description: string | null; price: number };
type Resp = {
  categories: { id: string; name: string }[];
  items: Listing[];
  page: number;
  lastPage: number;
};

function ListingCard({ item, onBuy, pending }: { item: Listing; onBuy: (qty: number) => void; pending: boolean }) {
  const [qty, setQty] = useState(1);
  const soldOut = item.stock <= 0;
  return (
    <div className="flex flex-col rounded-3xl border border-border bg-surface p-5">
      <h3 className="text-[15px] font-semibold">{item.title}</h3>
      {item.description && <p className="mt-1 line-clamp-2 text-xs text-muted">{item.description}</p>}
      <p className="mt-3 text-xs text-muted">{soldOut ? "Out of stock" : `${item.stock} in stock`}</p>
      <p className="mt-1 text-xl font-bold">{formatNaira(item.price)}</p>
      <div className="mt-auto flex items-center gap-2 pt-4">
        <input
          type="number"
          min={1}
          max={Math.max(1, Math.min(item.stock, 100))}
          value={qty}
          onChange={(e) => setQty(Math.max(1, Math.floor(Number(e.target.value)) || 1))}
          aria-label="Quantity"
          className="w-20 rounded-full border border-border bg-background px-4 py-2.5 text-sm outline-none focus:border-brand"
        />
        <button
          type="button"
          disabled={soldOut || pending || qty > item.stock}
          onClick={() => onBuy(qty)}
          className="flex-1 rounded-full bg-ink py-2.5 text-sm font-semibold text-ink-foreground disabled:opacity-50"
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
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);

  const { data, isPending, error } = useQuery({
    queryKey: ["accounts", query, category, page],
    queryFn: () =>
      api<Resp>(`/api/accounts/listings?search=${encodeURIComponent(query)}&category=${category}&page=${page}`),
    retry: false,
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

  return (
    <div>
      <h1 className="text-3xl font-bold tracking-tight">Social media accounts</h1>
      <p className="mt-2 text-muted">Verified accounts delivered instantly after purchase.</p>

      <form
        className="mt-6 flex items-center rounded-full border border-border bg-surface py-1.5 pl-6 pr-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setQuery(search.trim());
        }}
      >
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search accounts (e.g. Instagram)"
          aria-label="Search accounts"
          className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted"
        />
        <button type="submit" className="rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-brand-foreground">
          Search
        </button>
      </form>

      {data && data.categories.length > 0 && (
        <div className="no-scrollbar -mx-4 mt-5 flex gap-3 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          {[{ id: "", name: "All" }, ...data.categories].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setCategory(c.id);
                setPage(1);
              }}
              className={`shrink-0 rounded-full border px-4 py-2 text-sm font-medium ${
                category === c.id ? "border-ink bg-ink text-ink-foreground" : "border-border bg-surface"
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      )}

      {isPending && <p className="mt-10 text-muted">Loading…</p>}
      {error && (
        <p className="mt-10 rounded-2xl border border-border bg-surface p-6 text-muted">
          Accounts are unavailable right now. Please try again later.
        </p>
      )}
      {data && data.items.length === 0 && <p className="mt-10 text-muted">No accounts found.</p>}

      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {data?.items.map((item) => (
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
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-full border border-border px-4 py-2 disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-muted">
            Page {data.page} of {data.lastPage}
          </span>
          <button
            type="button"
            disabled={page >= data.lastPage}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-full border border-border px-4 py-2 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
