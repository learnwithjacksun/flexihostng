"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import Select from "@/components/ui/select";
import { api, usePurchase } from "@/lib/api-client";
import { formatNaira } from "@/lib/money";

type Item = { id: string; name: string; per1000: number; min: number; max: number };
type Catalog = { categories: { name: string; items: Item[] }[] };

export default function BoostingPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { guard, onError } = usePurchase();

  const { data, isPending } = useQuery({ queryKey: ["boosting"], queryFn: () => api<Catalog>("/api/boosting/services") });

  const [category, setCategory] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [link, setLink] = useState("");
  const [quantity, setQuantity] = useState<number | "">("");

  const service = useMemo(
    () => data?.categories.flatMap((c) => c.items).find((i) => i.id === serviceId),
    [data, serviceId],
  );
  const items = data?.categories.find((c) => c.name === category)?.items ?? [];
  const qty = typeof quantity === "number" ? quantity : 0;
  const price = service ? Math.ceil((service.per1000 * qty) / 1000) : 0;
  const qtyOk = !!service && qty >= service.min && qty <= service.max;
  const valid = qtyOk && link.trim().length > 3;

  const buy = useMutation({
    mutationFn: () => api<{ orderId: string }>("/api/orders/boosting", { serviceId, link: link.trim(), quantity: qty }),
    onSuccess: (d) => {
      toast.success("Order placed");
      queryClient.invalidateQueries({ queryKey: ["me"] });
      router.push(`/orders/${d.orderId}`);
    },
    onError,
  });

  return (
    <div className="max-w-xl">
      <h1 className="text-3xl font-bold tracking-tight">Social media boosting</h1>
      <p className="mt-2 text-muted">Followers, likes, views and more, delivered to your link.</p>

      {isPending && <p className="mt-10 text-muted">Loading services…</p>}
      {data && data.categories.length === 0 && (
        <p className="mt-10 rounded-2xl border border-border bg-surface p-6 text-muted">
          No boosting services are available yet. Please check back soon.
        </p>
      )}

      {data && data.categories.length > 0 && (
        <div className="mt-8 space-y-5">
          <div>
            <label className="text-sm font-medium">Category</label>
            <div className="mt-2">
              <Select
                searchable
                size="lg"
                options={data.categories.map((c) => ({ value: c.name, label: c.name }))}
                value={category}
                onChange={(v) => {
                  setCategory(v);
                  setServiceId("");
                }}
                placeholder="Choose a category"
              />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium">Service</label>
            <div className="mt-2">
              <Select
                searchable
                size="lg"
                options={items.map((i) => ({ value: i.id, label: i.name }))}
                value={serviceId}
                onChange={setServiceId}
                placeholder={category ? "Choose a service" : "Pick a category first"}
                disabled={!category}
              />
            </div>
            {service && (
              <p className="mt-2 px-2 text-xs text-muted">
                {formatNaira(service.per1000)} per 1,000 · min {service.min.toLocaleString()} · max{" "}
                {service.max.toLocaleString()}
              </p>
            )}
          </div>
          <div>
            <label htmlFor="link" className="text-sm font-medium">
              Link
            </label>
            <input
              id="link"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://instagram.com/yourpage"
              className="mt-2 w-full rounded-full border border-border bg-surface px-5 py-3 text-[15px] outline-none focus:border-brand"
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
              className="mt-2 w-full rounded-full border border-border bg-surface px-5 py-3 text-[15px] outline-none focus:border-brand"
            />
            {service && quantity !== "" && !qtyOk && (
              <p className="mt-2 px-2 text-xs text-red-500">
                Enter between {service.min.toLocaleString()} and {service.max.toLocaleString()}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-border bg-surface px-5 py-4">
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
        </div>
      )}
    </div>
  );
}
