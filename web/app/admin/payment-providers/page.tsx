"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Card, PageHeader, inputCls, smallBtn } from "@/components/admin/ui";
import CopyButton from "@/components/ui/copy-button";
import { api } from "@/lib/api-client";

type G = {
  id: "paystack" | "korapay" | "questpay";
  label: string;
  enabled: boolean;
  hasKey: boolean;
  source: "db" | "env" | "none";
  keyHint: string | null;
  baseUrl: string | null;
  webhookUrl: string;
};

const keyLabel: Record<G["id"], string> = {
  paystack: "Secret key (sk_live_… or sk_test_…)",
  korapay: "Secret key",
  questpay: "API key (qp_live_sk_…)",
};

function GatewayCard({ g, onChange }: { g: G; onChange: () => void }) {
  const [secret, setSecret] = useState("");
  const [editing, setEditing] = useState(!g.hasKey);
  const [baseUrl, setBaseUrl] = useState(g.baseUrl ?? "");

  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => api(`/api/admin/payment-gateways/${g.id}`, body, "PATCH"),
    onSuccess: () => {
      toast.success(`${g.label} saved`);
      setSecret("");
      setEditing(false);
      onChange();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const test = useMutation({
    mutationFn: () => api<{ ok: boolean; message: string }>(`/api/admin/payment-gateways/${g.id}/test`, {}),
    onSuccess: (r) => (r.ok ? toast.success(r.message) : toast.error(r.message)),
    onError: (e: Error) => toast.error(e.message),
  });

  const status = !g.hasKey ? "Not configured" : g.enabled ? "Live for customers" : "Disabled";
  const dot = !g.hasKey ? "bg-zinc-400" : g.enabled ? "bg-green-500" : "bg-amber-500";

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-lg font-bold">{g.label}</p>
          <p className="mt-0.5 flex items-center gap-2 text-xs text-muted">
            <span className={`size-2 rounded-full ${dot}`} />
            {status}
            {g.source === "env" && " · using the server environment key"}
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={g.enabled}
            disabled={!g.hasKey || save.isPending}
            onChange={(e) => save.mutate({ enabled: e.target.checked })}
          />
          Enabled
        </label>
      </div>

      <div className="mt-5">
        <label className="text-sm font-medium">{keyLabel[g.id]}</label>
        {editing ? (
          <div className="mt-2 flex flex-wrap gap-2">
            <input
              type="password"
              autoComplete="off"
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              placeholder="Paste the key"
              className={`${inputCls} min-w-0 flex-1 basis-64`}
            />
            <button type="button" disabled={secret.trim().length < 8 || save.isPending} onClick={() => save.mutate({ secret })} className={smallBtn}>
              {save.isPending ? "Saving…" : "Save key"}
            </button>
            {g.hasKey && (
              <button type="button" onClick={() => { setEditing(false); setSecret(""); }} className={smallBtn}>
                Cancel
              </button>
            )}
          </div>
        ) : (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-border bg-background px-4 py-2 text-sm">
              {"••••••••"}
              {g.keyHint}
            </span>
            <button type="button" onClick={() => setEditing(true)} className={smallBtn}>
              Replace key
            </button>
            <button type="button" disabled={test.isPending} onClick={() => test.mutate()} className={smallBtn}>
              {test.isPending ? "Testing…" : "Test key"}
            </button>
            {g.source === "db" && (
              <button
                type="button"
                onClick={() => confirm(`Remove the saved ${g.label} key? ${g.label} will stop working unless an environment key exists.`) && save.mutate({ clearSecret: true })}
                className={`${smallBtn} text-red-500`}
              >
                Remove key
              </button>
            )}
          </div>
        )}
        <p className="mt-2 text-xs text-muted">
          Encrypted before it&apos;s stored and never shown again. Only the last 4 characters are displayed.
        </p>
      </div>

      {g.id === "questpay" && (
        <div className="mt-5">
          <label className="text-sm font-medium">API base URL</label>
          <div className="mt-2 flex flex-wrap gap-2">
            <input
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://payments-backend.questlabs.cc/api"
              className={`${inputCls} min-w-0 flex-1 basis-64`}
            />
            <button type="button" disabled={baseUrl === (g.baseUrl ?? "")} onClick={() => save.mutate({ baseUrl })} className={smallBtn}>
              Save URL
            </button>
          </div>
        </div>
      )}

      <div className="mt-5">
        <label className="text-sm font-medium">Webhook URL</label>
        <p className="mt-1 text-xs text-muted">Paste this into the {g.label} dashboard so payments credit wallets automatically.</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <code className="min-w-0 flex-1 basis-64 break-all rounded-2xl border border-border bg-background px-4 py-2 text-xs">{g.webhookUrl}</code>
          <CopyButton text={g.webhookUrl} label="Copy URL" />
        </div>
        {g.webhookUrl.includes("localhost") && (
          <p className="mt-2 text-xs text-amber-600">This is a local address. Set APP_URL to your public domain (or use a tunnel) so the gateway can reach it.</p>
        )}
      </div>
    </Card>
  );
}

function Limits() {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ["admin-limits"], queryFn: () => api<{ min: number; max: number }>("/api/admin/settings") });
  const [min, setMin] = useState<string | null>(null);
  const [max, setMax] = useState<string | null>(null);
  const minV = min ?? String(data?.min ?? "");
  const maxV = max ?? String(data?.max ?? "");

  const save = useMutation({
    mutationFn: () => api("/api/admin/settings", { min: Number(minV), max: Number(maxV) }, "PATCH"),
    onSuccess: () => {
      toast.success("Limits saved");
      queryClient.invalidateQueries({ queryKey: ["admin-limits"] });
      queryClient.invalidateQueries({ queryKey: ["gateways"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Card>
      <p className="text-lg font-bold">Wallet top-up limits</p>
      <p className="mt-1 text-xs text-muted">The smallest and largest single top-up a customer can make, in naira.</p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <input className={`${inputCls} w-36`} inputMode="numeric" value={minV} onChange={(e) => setMin(e.target.value)} aria-label="Minimum" placeholder="Minimum" />
        <span className="text-muted">to</span>
        <input className={`${inputCls} w-40`} inputMode="numeric" value={maxV} onChange={(e) => setMax(e.target.value)} aria-label="Maximum" placeholder="Maximum" />
        <button type="button" disabled={save.isPending || !Number(minV) || !Number(maxV)} onClick={() => save.mutate()} className={smallBtn}>
          Save limits
        </button>
      </div>
    </Card>
  );
}

export default function PaymentProviders() {
  const queryClient = useQueryClient();
  const { data, isPending } = useQuery({
    queryKey: ["admin-gateways"],
    queryFn: () => api<{ items: G[] }>("/api/admin/payment-gateways"),
  });
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-gateways"] });
    queryClient.invalidateQueries({ queryKey: ["gateways"] });
  };

  return (
    <div>
      <PageHeader
        title="Payment providers"
        subtitle="Choose which payment methods customers can use to fund their wallets, and enter their keys here. Keys are encrypted in the database."
      />
      {isPending && <p className="text-muted">Loading…</p>}
      <div className="space-y-5">
        {data?.items.map((g) => (
          // key includes state so the card resets after a save
          <GatewayCard key={`${g.id}-${g.hasKey}-${g.keyHint}-${g.baseUrl}`} g={g} onChange={refresh} />
        ))}
        <Limits />
      </div>
    </div>
  );
}
