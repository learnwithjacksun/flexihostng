"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import { Alert02Icon, ArrowUpRight01Icon, Key01Icon, LinkSquare02Icon, SentIcon } from "@hugeicons/core-free-icons";
import CopyCode from "@/components/docs/copy-code";
import RequireAuth from "@/components/require-auth";
import CopyButton from "@/components/ui/copy-button";
import { Toggle } from "@/components/ui/filters";
import { api } from "@/lib/api-client";

type KeyRow = { id: string; name: string; display: string; createdAt: string | null; lastUsedAt: string | null };
type KeysResp = { keys: KeyRow[]; maxKeys: number; access: { platform: boolean; account: boolean; rateLimitPerMin: number } };
type Endpoint = {
  url: string;
  events: string[];
  enabled: boolean;
  secretHint: string;
  disabledReason: string | null;
  consecutiveFailures: number;
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
};
type WebhookResp = { endpoint: Endpoint | null; events: string[] };
type Delivery = {
  id: string;
  eventId: string;
  type: string;
  status: "pending" | "delivered" | "failed";
  attempts: number;
  lastStatusCode: number | null;
  lastError: string | null;
  nextAttemptAt: string | null;
  createdAt: string | null;
  payload: unknown;
};

const EVENT_LABELS: Record<string, string> = {
  "order.completed": "Order completed (SMS code received, boost finished, accounts delivered)",
  "order.refunded": "Order refunded (number expired or cancelled, failed order, admin refund)",
  "order.partial": "Boost partly delivered (the undelivered part is refunded)",
  "order.review": "Order needs manual review",
};

const card = "rounded-3xl border border-border p-5 sm:p-6";
const input =
  "w-full rounded-full border border-border bg-surface px-4 py-2.5 text-sm outline-none transition placeholder:text-muted focus:border-brand";
const btn = "inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition disabled:opacity-50";

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" }) : "Never";

function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="w-full max-w-lg rounded-3xl border border-border bg-background p-6 shadow-2xl"
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
          >
            <h2 className="text-lg font-bold">{title}</h2>
            <div className="mt-3">{children}</div>
            <button type="button" onClick={onClose} className={`${btn} mt-6 w-full bg-ink text-ink-foreground`}>
              I&apos;ve saved it
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function SecretBox({ value }: { value: string }) {
  return (
    <div className="flex items-center gap-2 rounded-2xl border border-border bg-surface p-3">
      <code className="min-w-0 flex-1 break-all font-mono text-xs">{value}</code>
      <CopyButton text={value} variant="icon" />
    </div>
  );
}

// ---- API keys ----

function KeysCard() {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ["dev-keys"], queryFn: () => api<KeysResp>("/api/developer/keys") });
  const [name, setName] = useState("");
  const [newKey, setNewKey] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: () => api<{ key: string }>("/api/developer/keys", { name: name.trim() }),
    onSuccess: (d) => {
      setNewKey(d.key);
      setName("");
      queryClient.invalidateQueries({ queryKey: ["dev-keys"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const revoke = useMutation({
    mutationFn: (id: string) => api(`/api/developer/keys/${id}`, undefined, "DELETE"),
    onSuccess: () => {
      toast.success("Key revoked. It stops working immediately.");
      setConfirming(null);
      queryClient.invalidateQueries({ queryKey: ["dev-keys"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const keys = data?.keys ?? [];
  const full = data ? keys.length >= data.maxKeys : false;

  return (
    <section className={card}>
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-brand/10 text-brand">
          <HugeiconsIcon icon={Key01Icon} size={20} />
        </span>
        <div>
          <h2 className="text-lg font-bold">API keys</h2>
          <p className="mt-0.5 text-sm text-muted">
            Keys act on your account and wallet. Keep them on your server and never put them in a website or app.
          </p>
        </div>
      </div>

      {data && !data.access.platform && (
        <p className="mt-4 rounded-2xl bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-400">
          The FlexiHost API is temporarily unavailable. Your keys will work again when it&apos;s back.
        </p>
      )}
      {data && !data.access.account && (
        <p className="mt-4 rounded-2xl bg-red-500/10 p-3 text-sm text-red-600 dark:text-red-400">
          API access is turned off for your account. Please contact support.
        </p>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) create.mutate();
        }}
        className="mt-5 flex flex-col gap-2 sm:flex-row"
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          placeholder="Key name, e.g. My website"
          aria-label="New key name"
          className={input}
          disabled={full}
        />
        <button type="submit" disabled={!name.trim() || create.isPending || full} className={`${btn} shrink-0 bg-ink text-ink-foreground`}>
          {create.isPending ? "Creating…" : "Create key"}
        </button>
      </form>
      {full && <p className="mt-2 px-2 text-xs text-muted">You have the maximum of {data?.maxKeys} keys. Revoke one to create another.</p>}

      <ul className="mt-5 divide-y divide-border rounded-2xl border border-border">
        {keys.length === 0 && <li className="p-4 text-sm text-muted">No API keys yet.</li>}
        {keys.map((k) => (
          <li key={k.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{k.name}</p>
              <p className="mt-0.5 font-mono text-xs text-muted">{k.display}</p>
              <p className="mt-1 text-xs text-muted">
                Created {when(k.createdAt)} · Last used {when(k.lastUsedAt)}
              </p>
            </div>
            {confirming === k.id ? (
              <div className="flex shrink-0 gap-2">
                <button type="button" onClick={() => setConfirming(null)} className={`${btn} border border-border`}>
                  Keep
                </button>
                <button
                  type="button"
                  onClick={() => revoke.mutate(k.id)}
                  disabled={revoke.isPending}
                  className={`${btn} bg-red-600 text-white`}
                >
                  {revoke.isPending ? "Revoking…" : "Revoke now"}
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirming(k.id)} className={`${btn} shrink-0 border border-border hover:border-red-500 hover:text-red-600`}>
                Revoke
              </button>
            )}
          </li>
        ))}
      </ul>
      {data && (
        <p className="mt-3 px-1 text-xs text-muted">Each key can make {data.access.rateLimitPerMin} requests per minute.</p>
      )}

      <Dialog open={!!newKey} onClose={() => setNewKey(null)} title="Your new API key">
        <p className="text-sm text-muted">
          Copy it now and store it somewhere safe. For your security we only show it once. If you lose it, revoke it and create a new one.
        </p>
        <div className="mt-4">{newKey && <SecretBox value={newKey} />}</div>
      </Dialog>
    </section>
  );
}

// ---- Webhook ----

function WebhookForm({ initial, events }: { initial: Endpoint | null; events: string[] }) {
  const queryClient = useQueryClient();
  const [url, setUrl] = useState(initial?.url ?? "");
  const [chosen, setChosen] = useState<string[]>(initial?.events ?? events);
  const [enabled, setEnabled] = useState(initial?.enabled ?? true);
  const [secret, setSecret] = useState<string | null>(null);
  const [newSecret, setNewSecret] = useState<string | null>(null);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["dev-webhook"] });

  const save = useMutation({
    mutationFn: () => api<{ secret: string | null }>("/api/developer/webhook", { url: url.trim(), events: chosen, enabled }, "PUT"),
    onSuccess: (d) => {
      toast.success("Webhook saved");
      if (d.secret) setNewSecret(d.secret);
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const reveal = useMutation({
    mutationFn: () => api<{ secret: string }>("/api/developer/webhook/secret"),
    onSuccess: (d) => setSecret(d.secret),
    onError: (e: Error) => toast.error(e.message),
  });
  const rotate = useMutation({
    mutationFn: () => api<{ secret: string }>("/api/developer/webhook/secret", {}),
    onSuccess: (d) => {
      setConfirmRotate(false);
      setSecret(null);
      setNewSecret(d.secret);
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const test = useMutation({
    mutationFn: () =>
      api<{ ok: boolean; statusCode: number | null; error: string | null }>("/api/developer/webhook/test", {}),
    onSuccess: (d) => {
      if (d.ok) toast.success(`Test event delivered (HTTP ${d.statusCode})`);
      else toast.error(`Test event failed: ${d.error ?? "no response"}`);
      queryClient.invalidateQueries({ queryKey: ["dev-deliveries"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: () => api("/api/developer/webhook", undefined, "DELETE"),
    onSuccess: () => {
      toast.success("Webhook removed");
      setUrl("");
      setChosen(events);
      setEnabled(true);
      setConfirmRemove(false);
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleEvent = (ev: string) => setChosen((c) => (c.includes(ev) ? c.filter((x) => x !== ev) : [...c, ev]));

  return (
    <>
      {initial?.disabledReason && !initial.enabled && (
        <p className="mt-4 flex items-start gap-2 rounded-2xl bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-400">
          <HugeiconsIcon icon={Alert02Icon} size={18} className="mt-0.5 shrink-0" />
          {initial.disabledReason}
        </p>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
        className="mt-5 space-y-5"
      >
        <div>
          <label htmlFor="wh-url" className="mb-1.5 block text-sm font-medium">
            Endpoint URL
          </label>
          <input
            id="wh-url"
            type="url"
            inputMode="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://your-server.com/webhooks/flexihost"
            className={input}
          />
          <p className="mt-1.5 px-2 text-xs text-muted">Must be a public https:// URL. We send a signed POST request for each event.</p>
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-medium">Events</legend>
          <div className="space-y-2">
            {events.map((ev) => (
              <label key={ev} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-border p-3 hover:border-muted">
                <input
                  type="checkbox"
                  checked={chosen.includes(ev)}
                  onChange={() => toggleEvent(ev)}
                  className="mt-0.5 size-4 shrink-0 accent-[var(--brand)]"
                />
                <span className="min-w-0">
                  <span className="block font-mono text-xs font-semibold">{ev}</span>
                  <span className="block text-xs text-muted">{EVENT_LABELS[ev] ?? ev}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Toggle on={enabled} onChange={setEnabled} label={enabled ? "Sending events" : "Paused"} />
          <button type="submit" disabled={!url.trim() || chosen.length === 0 || save.isPending} className={`${btn} bg-ink text-ink-foreground`}>
            {save.isPending ? "Saving…" : initial ? "Save changes" : "Create webhook"}
          </button>
        </div>
      </form>

      {initial && (
        <div className="mt-6 space-y-4 border-t border-border pt-5">
          <div>
            <p className="text-sm font-medium">Signing secret</p>
            <p className="mt-0.5 text-xs text-muted">
              Use it to check the <code className="font-mono">FlexiHost-Signature</code> header on every request.{" "}
              <Link href="/docs#webhook-signatures" className="font-semibold text-brand hover:underline">
                How to verify
              </Link>
            </p>
            <div className="mt-2">
              {secret ? (
                <SecretBox value={secret} />
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <code className="rounded-full bg-surface px-3 py-1.5 font-mono text-xs">whsec_…{initial.secretHint}</code>
                  <button type="button" onClick={() => reveal.mutate()} disabled={reveal.isPending} className={`${btn} border border-border`}>
                    Reveal
                  </button>
                </div>
              )}
            </div>
            <div className="mt-2">
              {confirmRotate ? (
                <span className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-muted">The old secret stops working right away.</span>
                  <button type="button" onClick={() => setConfirmRotate(false)} className={`${btn} border border-border`}>
                    Cancel
                  </button>
                  <button type="button" onClick={() => rotate.mutate()} disabled={rotate.isPending} className={`${btn} bg-ink text-ink-foreground`}>
                    Rotate now
                  </button>
                </span>
              ) : (
                <button type="button" onClick={() => setConfirmRotate(true)} className="text-xs font-semibold text-brand hover:underline">
                  Rotate secret
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => test.mutate()} disabled={test.isPending} className={`${btn} border border-border`}>
              <HugeiconsIcon icon={SentIcon} size={16} />
              {test.isPending ? "Sending…" : "Send test event"}
            </button>
            {confirmRemove ? (
              <>
                <button type="button" onClick={() => setConfirmRemove(false)} className={`${btn} border border-border`}>
                  Keep webhook
                </button>
                <button type="button" onClick={() => remove.mutate()} disabled={remove.isPending} className={`${btn} bg-red-600 text-white`}>
                  Remove webhook
                </button>
              </>
            ) : (
              <button type="button" onClick={() => setConfirmRemove(true)} className={`${btn} border border-border hover:border-red-500 hover:text-red-600`}>
                Remove
              </button>
            )}
          </div>
          <p className="text-xs text-muted">
            Last delivered: {when(initial.lastSuccessAt)}
            {initial.consecutiveFailures > 0 && ` · ${initial.consecutiveFailures} failed attempt${initial.consecutiveFailures === 1 ? "" : "s"} in a row`}
          </p>
        </div>
      )}

      <Dialog open={!!newSecret} onClose={() => setNewSecret(null)} title="Webhook signing secret">
        <p className="text-sm text-muted">
          Add this to your server (for example as <code className="font-mono">FLEXIHOST_WEBHOOK_SECRET</code>) to verify that requests really come from FlexiHost. You can reveal it again later.
        </p>
        <div className="mt-4">{newSecret && <SecretBox value={newSecret} />}</div>
      </Dialog>
    </>
  );
}

function WebhookCard() {
  const { data, isPending } = useQuery({ queryKey: ["dev-webhook"], queryFn: () => api<WebhookResp>("/api/developer/webhook") });
  return (
    <section className={card}>
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-brand/10 text-brand">
          <HugeiconsIcon icon={LinkSquare02Icon} size={20} />
        </span>
        <div>
          <h2 className="text-lg font-bold">
            Webhook <span className="ml-1 rounded-full bg-surface px-2 py-0.5 align-middle text-[11px] font-medium text-muted">optional</span>
          </h2>
          <p className="mt-0.5 text-sm text-muted">
            Get notified on your server when an order changes, instead of polling. Works for orders from the website, the Telegram bot and the API.
          </p>
        </div>
      </div>
      {isPending || !data ? (
        <div className="mt-5 h-40 animate-pulse rounded-2xl bg-surface" />
      ) : (
        // Re-mount the form when the saved endpoint changes, so its fields reflect the server state.
        <WebhookForm key={data.endpoint ? `${data.endpoint.url}|${data.endpoint.secretHint}|${data.endpoint.enabled}` : "new"} initial={data.endpoint} events={data.events} />
      )}
    </section>
  );
}

// ---- Deliveries ----

const STATUS_STYLE: Record<Delivery["status"], string> = {
  delivered: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  pending: "bg-sky-500/15 text-sky-600",
  failed: "bg-red-500/15 text-red-500",
};

function DeliveriesCard() {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ["dev-deliveries"],
    queryFn: () => api<{ items: Delivery[] }>("/api/developer/webhook/deliveries"),
    refetchInterval: 15_000,
  });
  const resend = useMutation({
    mutationFn: (id: string) => api<{ ok: boolean; statusCode: number | null; error: string | null }>(`/api/developer/webhook/deliveries/${id}/retry`, {}),
    onSuccess: (d) => {
      if (d.ok) toast.success(`Delivered (HTTP ${d.statusCode})`);
      else toast.error(`Still failing: ${d.error ?? "no response"}`);
      queryClient.invalidateQueries({ queryKey: ["dev-deliveries"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const items = data?.items ?? [];
  return (
    <section className={card}>
      <h2 className="text-lg font-bold">Recent webhook deliveries</h2>
      <p className="mt-0.5 text-sm text-muted">The last 50 events, kept for 30 days. Failed deliveries are retried automatically for about a day.</p>
      <ul className="mt-5 space-y-2">
        {items.length === 0 && <li className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted">No deliveries yet.</li>}
        {items.map((d) => (
          <li key={d.id} className="rounded-2xl border border-border p-3 sm:p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_STYLE[d.status]}`}>{d.status}</span>
              <code className="font-mono text-xs font-semibold">{d.type}</code>
              <span className="text-xs text-muted">{when(d.createdAt)}</span>
              <span className="ml-auto text-xs text-muted">
                {d.lastStatusCode ? `HTTP ${d.lastStatusCode}` : "No response"} · {d.attempts} attempt{d.attempts === 1 ? "" : "s"}
              </span>
            </div>
            {d.lastError && d.status !== "delivered" && <p className="mt-2 text-xs text-red-500">{d.lastError}</p>}
            {d.nextAttemptAt && <p className="mt-1 text-xs text-muted">Next retry {when(d.nextAttemptAt)}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <details className="min-w-0 flex-1 text-xs">
                <summary className="cursor-pointer font-medium text-muted hover:text-foreground">Payload</summary>
                <pre className="mt-2 max-h-72 overflow-auto rounded-xl bg-[#0e0b16] p-3 font-mono text-[11px] leading-relaxed text-[#e4e4f9]">
                  {JSON.stringify(d.payload, null, 2)}
                </pre>
              </details>
              {d.status !== "pending" && (
                <button type="button" onClick={() => resend.mutate(d.id)} disabled={resend.isPending} className="text-xs font-semibold text-brand hover:underline disabled:opacity-50">
                  Resend
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---- Page ----

function QuickStart() {
  const base = `${typeof window === "undefined" ? "" : window.location.origin}/api/v1`;
  const snippet = `curl ${base}/balance \\\n  -H "Authorization: Bearer fh_live_your_key"`;
  return (
    <section className={card}>
      <h2 className="text-lg font-bold">Quick start</h2>
      <p className="mt-0.5 text-sm text-muted">Every request uses this base URL and your key in the Authorization header.</p>
      <div className="mt-4 flex items-center gap-2 rounded-2xl border border-border bg-surface p-3">
        <code className="min-w-0 flex-1 truncate font-mono text-xs">{base}</code>
        <CopyButton text={base} variant="icon" />
      </div>
      <div className="relative mt-3">
        <pre className="overflow-x-auto rounded-2xl bg-[#0e0b16] p-4 pr-12 font-mono text-xs leading-relaxed text-[#e4e4f9]">{snippet}</pre>
        <div className="absolute right-2 top-2">
          <CopyCode text={snippet.replace(/\\\n\s+/g, "")} />
        </div>
      </div>
      <Link href="/docs" className={`${btn} mt-4 bg-brand text-brand-foreground hover:brightness-110`}>
        Read the API docs
        <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} />
      </Link>
    </section>
  );
}

function Developers() {
  return (
    <div className="max-w-3xl">
      <h1 className="text-3xl font-bold tracking-tight">Developers</h1>
      <p className="mt-2 text-muted">
        Buy virtual numbers, boosts and accounts from your own app or website with the FlexiHost API. It uses your wallet and the same prices as the website.
      </p>
      <div className="mt-8 space-y-6">
        <QuickStart />
        <KeysCard />
        <WebhookCard />
        <DeliveriesCard />
      </div>
    </div>
  );
}

export default function DevelopersPage() {
  return <RequireAuth>{() => <Developers />}</RequireAuth>;
}
