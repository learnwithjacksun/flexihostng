"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  ArrowDown01Icon,
  ArrowLeft01Icon,
  Cancel01Icon,
  RocketIcon,
  SmartPhone01Icon,
  UserMultiple02Icon,
} from "@hugeicons/core-free-icons";
import { Badge, Card, smallBtn, when } from "@/components/admin/ui";
import Select from "@/components/ui/select";
import { api } from "@/lib/api-client";
import { adapterForKind, buildUrl, kindMeta, presets, type Kind, type Preset } from "@/lib/provider-presets";

type P = {
  id: string;
  name: string;
  kind: Kind;
  adapter: string;
  baseUrl: string;
  markupPercent: number;
  fixedMarkupKobo: number;
  currencyRate: number;
  active: boolean;
  keyHint: string | null;
  lastTest: { ok: boolean; at: string; message: string; balance?: number; currency?: string | null } | null;
};

const kindIcon = { smm: RocketIcon, numbers: SmartPhone01Icon, accounts: UserMultiple02Icon } as const;
const field =
  "w-full rounded-full border border-border bg-background px-4 py-2.5 text-sm outline-none focus:border-brand";
const dots = "••••";
const nairaToKobo = (v: string) => Math.max(0, Math.round((Number(v) || 0) * 100));
const fixedHint: Record<Kind, string> = {
  smm: "Flat ₦ added per 1,000 on top of the %.",
  numbers: "Flat ₦ added per number on top of the %.",
  accounts: "Flat ₦ added per account on top of the %.",
};

/** The provider-side balance from the last successful test. Older tests only kept it inside the message text. */
function lastBalance(t: P["lastTest"]): { amount: number; currency: string | null } | null {
  if (!t?.ok) return null;
  if (typeof t.balance === "number" && Number.isFinite(t.balance)) return { amount: t.balance, currency: t.currency ?? null };
  const m = /Balance (?:([A-Z]{3}) )?(-?\d+(?:\.\d+)?)(?: ([A-Z]{3}))?/.exec(t.message);
  return m ? { amount: Number(m[2]), currency: m[1] ?? m[3] ?? null } : null;
}

function formatBalance(b: { amount: number; currency: string | null }) {
  const n = b.amount.toLocaleString("en-NG", { maximumFractionDigits: 2 });
  if (!b.currency || b.currency === "NGN") return `₦${n}`;
  return `${b.currency} ${n}`;
}

function Label({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <div className="mb-1.5">
      <p className="text-sm font-medium">{children}</p>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

/* ------------------------------ Add provider dialog ------------------------------ */

function AddDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [preset, setPreset] = useState<Preset | null>(null);
  const [kind, setKind] = useState<Kind>("smm");
  const [form, setForm] = useState({ name: "", url: "", apiKey: "", markup: "20", fixed: "0", rate: "1" });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const effKind: Kind = preset?.pickKind ? kind : (preset?.kind ?? "smm");
  const adapter = preset?.pickKind ? adapterForKind[kind] : preset?.adapter;
  const needsUrl = !!preset && !preset.url;
  const finalUrl = preset ? buildUrl(preset, form.url) : "";
  const valid = !!preset && form.name.trim() && form.apiKey.trim() && (!needsUrl || form.url.trim().length > 3);

  const create = useMutation({
    mutationFn: () =>
      api<{ provider: { id: string } }>("/api/admin/providers", {
        name: form.name.trim(),
        kind: effKind,
        adapter,
        baseUrl: finalUrl,
        apiKey: form.apiKey.trim(),
        markupPercent: Number(form.markup) || 0,
        fixedMarkupKobo: nairaToKobo(form.fixed),
        currencyRate: Number(form.rate) || 1,
      }),
    onSuccess: async (r) => {
      toast.success("Provider added. Testing the connection…");
      onDone();
      onClose();
      try {
        const t = await api<{ ok: boolean; error?: string }>(`/api/admin/providers/${r.provider.id}/test`, {});
        t.ok ? toast.success("Connected successfully") : toast.error(t.error || "Connection test failed. Check the URL and key.");
      } finally {
        onDone();
      }
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Add service provider"
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-border bg-background p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            {preset && (
              <button type="button" onClick={() => setPreset(null)} aria-label="Back" className="flex size-8 items-center justify-center rounded-full hover:bg-surface">
                <HugeiconsIcon icon={ArrowLeft01Icon} size={16} />
              </button>
            )}
            <div>
              <h2 className="text-xl font-bold tracking-tight">{preset ? `Connect ${preset.title}` : "Add a service provider"}</h2>
              <p className="text-sm text-muted">{preset ? "Enter the connection details." : "Choose what you want to connect."}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="flex size-8 items-center justify-center rounded-full text-muted hover:bg-surface">
            <HugeiconsIcon icon={Cancel01Icon} size={18} />
          </button>
        </div>

        {!preset ? (
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {presets.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPreset(p);
                  setForm((f) => ({ ...f, name: p.suggestedName }));
                }}
                className="flex items-start gap-3 rounded-2xl border border-border bg-surface p-4 text-left transition hover:border-brand"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand/20">
                  <HugeiconsIcon icon={p.pickKind ? Add01Icon : kindIcon[p.kind]} size={20} />
                </span>
                <span>
                  <span className="block text-sm font-semibold">{p.title}</span>
                  <span className="mt-0.5 block text-xs text-muted">{p.description}</span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            {preset.hint && <p className="rounded-2xl bg-surface px-4 py-3 text-xs text-muted">{preset.hint}</p>}

            {preset.pickKind && (
              <div>
                <Label>Service type</Label>
                <Select
                  size="lg"
                  value={kind}
                  onChange={(v) => setKind(v as Kind)}
                  options={(Object.keys(kindMeta) as Kind[]).map((k) => ({ value: k, label: kindMeta[k].label }))}
                />
              </div>
            )}

            <div>
              <Label>Name</Label>
              <input className={field} value={form.name} onChange={set("name")} placeholder="e.g. My SMM panel" />
            </div>

            {needsUrl && (
              <div>
                <Label hint={preset.customUrl ? "The full API endpoint." : "Just the domain. We add the API path."}>
                  {preset.customUrl ? "API URL" : "Panel domain"}
                </Label>
                <input className={field} value={form.url} onChange={set("url")} placeholder={preset.customUrl ? "https://provider.com/api" : "mypanel.com"} />
                {form.url.trim() && (
                  <p className="mt-1.5 break-all px-2 text-xs text-muted">
                    We&apos;ll call: <span className="font-medium text-foreground">{finalUrl}</span>
                  </p>
                )}
              </div>
            )}
            {!needsUrl && <p className="break-all px-1 text-xs text-muted">API URL: <span className="font-medium text-foreground">{finalUrl}</span></p>}

            <div>
              <Label hint="Encrypted before it's stored and never shown again.">API key</Label>
              <input className={field} type="password" autoComplete="off" value={form.apiKey} onChange={set("apiKey")} placeholder="Paste the API key" />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label hint="Added on top of the provider's price.">Markup %</Label>
                <input className={field} inputMode="decimal" value={form.markup} onChange={set("markup")} />
              </div>
              <div>
                <Label hint={fixedHint[effKind]}>Fixed markup ₦</Label>
                <input className={field} inputMode="decimal" value={form.fixed} onChange={set("fixed")} />
              </div>
              {effKind === "smm" && (
                <div>
                  <Label hint="₦ per 1 unit of the panel's currency (1 if it already prices in naira).">Currency rate</Label>
                  <input className={field} inputMode="decimal" value={form.rate} onChange={set("rate")} />
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={onClose} className={`${smallBtn} !px-5 !py-2.5 !text-sm`}>
                Cancel
              </button>
              <button
                type="button"
                disabled={!valid || create.isPending}
                onClick={() => create.mutate()}
                className="rounded-full bg-ink px-6 py-2.5 text-sm font-semibold text-ink-foreground disabled:opacity-50"
              >
                {create.isPending ? "Saving…" : "Add and test"}
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}

/* ------------------------------ Provider card ------------------------------ */

function ProviderCard({ p, onChange }: { p: P; onChange: () => void }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState(p.baseUrl);
  const [markup, setMarkup] = useState(String(p.markupPercent));
  const [fixed, setFixed] = useState(String((p.fixedMarkupKobo ?? 0) / 100));
  const [rate, setRate] = useState(String(p.currencyRate));
  const [newKey, setNewKey] = useState("");

  const patch = useMutation({
    mutationFn: (body: Record<string, unknown>) => api(`/api/admin/providers/${p.id}`, body, "PATCH"),
    onSuccess: () => {
      toast.success("Saved");
      setNewKey("");
      onChange();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const test = useMutation({
    mutationFn: () => api<{ ok: boolean; error?: string; balance?: number; currency?: string | null }>(`/api/admin/providers/${p.id}/test`, {}),
    onSettled: onChange,
    onSuccess: (r) => (r.ok ? toast.success("Connected successfully") : toast.error(r.error || "Connection failed")),
    onError: (e: Error) => toast.error(e.message),
  });
  const sync = useMutation({
    mutationFn: () => api<{ count: number }>(`/api/admin/providers/${p.id}/sync`, {}),
    onSuccess: (r) => {
      toast.success(`Synced ${r.count} services`);
      onChange();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: () => api(`/api/admin/providers/${p.id}`, undefined, "DELETE"),
    onSuccess: onChange,
    onError: (e: Error) => toast.error(e.message),
  });

  const bal = lastBalance(p.lastTest);
  const empty = !!bal && bal.amount <= 0;

  let host = p.baseUrl;
  try {
    host = new URL(p.baseUrl).host;
  } catch {}

  return (
    <Card className="!p-0 overflow-hidden">
      <div className="flex flex-wrap items-center gap-4 p-5">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand/20">
          <HugeiconsIcon icon={kindIcon[p.kind]} size={22} />
        </span>
        <div className="min-w-0 flex-1 basis-56">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-base font-bold">{p.name}</p>
            <Badge tone={p.active ? "green" : "gray"}>{p.active ? "Active" : "Disabled"}</Badge>
          </div>
          <p className="mt-0.5 truncate text-xs text-muted">
            {host} · key {dots}
            {p.keyHint ?? "saved"}
          </p>
          {p.lastTest ? (
            <p className={`mt-1 truncate text-xs ${p.lastTest.ok ? "text-green-600" : "text-red-500"}`}>
              {p.lastTest.ok ? "Connected" : "Failed"} · {p.lastTest.message} · {when(p.lastTest.at)}
            </p>
          ) : (
            <p className="mt-1 text-xs text-muted">Not tested yet</p>
          )}
        </div>
        <div
          className={`min-w-36 rounded-2xl border px-4 py-2 ${empty ? "border-red-500/40 bg-red-500/5" : "border-border bg-background"}`}
          title={bal ? `As of the last test, ${when(p.lastTest!.at)}` : undefined}
        >
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">API balance</p>
          {bal ? (
            <>
              <p className={`text-xl font-bold leading-tight tabular-nums ${empty ? "text-red-500" : ""}`}>{formatBalance(bal)}</p>
              <p className={`text-[11px] ${empty ? "text-red-500" : "text-muted"}`}>{empty ? "Empty, top up" : `as of ${when(p.lastTest!.at)}`}</p>
            </>
          ) : (
            <>
              <p className="text-xl font-bold leading-tight text-muted">-</p>
              <p className="text-[11px] text-muted">Press Test to check</p>
            </>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={smallBtn} disabled={test.isPending} onClick={() => test.mutate()}>
            {test.isPending ? "Testing…" : "Test"}
          </button>
          {p.kind === "smm" && (
            <button type="button" className={smallBtn} disabled={sync.isPending} onClick={() => sync.mutate()}>
              {sync.isPending ? "Syncing…" : "Sync services"}
            </button>
          )}
          <button
            type="button"
            role="switch"
            aria-checked={p.active}
            aria-label={p.active ? "Disable provider" : "Enable provider"}
            onClick={() => patch.mutate({ active: !p.active })}
            className={`relative h-6 w-11 rounded-full transition ${p.active ? "bg-green-500" : "bg-zinc-400/60"}`}
          >
            <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${p.active ? "left-[22px]" : "left-0.5"}`} />
          </button>
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
            className="flex items-center gap-1 rounded-full border border-border px-3.5 py-1.5 text-xs font-semibold hover:bg-background"
          >
            Settings
            <HugeiconsIcon icon={ArrowDown01Icon} size={14} className={`transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="space-y-5 border-t border-border bg-background/60 p-5">
              <div>
                <Label>API URL</Label>
                <div className="flex flex-wrap gap-2">
                  <input className={`${field} min-w-0 flex-1 basis-64`} value={url} onChange={(e) => setUrl(e.target.value)} />
                  <button type="button" className={smallBtn} disabled={url === p.baseUrl || patch.isPending} onClick={() => patch.mutate({ baseUrl: url })}>
                    Save URL
                  </button>
                </div>
              </div>

              <div>
                <Label hint="Encrypted before it's stored. The current key is never shown.">Replace API key</Label>
                <div className="flex flex-wrap gap-2">
                  <input className={`${field} min-w-0 flex-1 basis-64`} type="password" autoComplete="off" value={newKey} onChange={(e) => setNewKey(e.target.value)} placeholder={`Current key ${dots}${p.keyHint ?? ""}`} />
                  <button type="button" className={smallBtn} disabled={!newKey.trim() || patch.isPending} onClick={() => patch.mutate({ apiKey: newKey })}>
                    Save key
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-end gap-3">
                <div className="w-32">
                  <Label>Markup %</Label>
                  <input className={field} inputMode="decimal" value={markup} onChange={(e) => setMarkup(e.target.value)} />
                </div>
                <div className="w-40">
                  <Label hint={fixedHint[p.kind]}>Fixed markup ₦</Label>
                  <input className={field} inputMode="decimal" value={fixed} onChange={(e) => setFixed(e.target.value)} />
                </div>
                {p.kind === "smm" && (
                  <div className="w-40">
                    <Label>NGN rate</Label>
                    <input className={field} inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} />
                  </div>
                )}
                <button
                  type="button"
                  className={smallBtn}
                  disabled={patch.isPending}
                  onClick={() => patch.mutate({ markupPercent: Number(markup) || 0, fixedMarkupKobo: nairaToKobo(fixed), currencyRate: Number(rate) || 1 })}
                >
                  Save pricing
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-500/30 bg-red-500/5 p-4">
                <div>
                  <p className="text-sm font-semibold text-red-500">Delete provider</p>
                  <p className="text-xs text-muted">Removes this provider{p.kind === "smm" ? " and its synced services" : ""}. Past orders keep their history.</p>
                </div>
                <button
                  type="button"
                  disabled={remove.isPending}
                  onClick={() => confirm(`Delete ${p.name}?`) && remove.mutate()}
                  className={`${smallBtn} text-red-500`}
                >
                  Delete
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}

/* ------------------------------ Page body ------------------------------ */

export default function ProvidersTab() {
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const { data, isPending } = useQuery({ queryKey: ["admin-providers"], queryFn: () => api<{ items: P[] }>("/api/admin/providers") });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin-providers"] });

  const items = data?.items ?? [];
  const active = items.filter((p) => p.active).length;
  const failing = items.filter((p) => p.lastTest && !p.lastTest.ok).length;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2 text-xs">
          <Badge>{items.length} providers</Badge>
          <Badge tone="green">{active} active</Badge>
          {failing > 0 && <Badge tone="red">{failing} failing</Badge>}
        </div>
        <button type="button" onClick={() => setAdding(true)} className="flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-ink-foreground">
          <HugeiconsIcon icon={Add01Icon} size={16} />
          Add provider
        </button>
      </div>

      {isPending && <p className="text-muted">Loading…</p>}

      {(Object.keys(kindMeta) as Kind[]).map((k) => {
        const group = items.filter((p) => p.kind === k);
        return (
          <section key={k} className="mb-8">
            <div className="mb-3">
              <h2 className="text-lg font-bold">{kindMeta[k].plural}</h2>
              <p className="text-xs text-muted">{kindMeta[k].blurb}</p>
            </div>
            {group.length === 0 && !isPending ? (
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="w-full rounded-3xl border border-dashed border-border p-6 text-center text-sm text-muted hover:border-brand hover:text-foreground"
              >
                No {kindMeta[k].plural.toLowerCase()} yet. Add one to start selling this service.
              </button>
            ) : (
              <div className="space-y-3">
                {group.map((p) => (
                  <ProviderCard key={`${p.id}-${p.keyHint}-${p.baseUrl}-${p.markupPercent}-${p.fixedMarkupKobo}-${p.currencyRate}`} p={p} onChange={refresh} />
                ))}
              </div>
            )}
          </section>
        );
      })}

      <AnimatePresence>{adding && <AddDialog onClose={() => setAdding(false)} onDone={refresh} />}</AnimatePresence>
    </div>
  );
}
