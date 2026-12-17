"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { HugeiconsIcon } from "@hugeicons/react";
import { GiftIcon, TelegramIcon, UserAdd01Icon, WhatsappIcon } from "@hugeicons/core-free-icons";
import RequireAuth from "@/components/require-auth";
import CopyButton from "@/components/ui/copy-button";
import { formatNaira } from "@/lib/money";

type Referrals = {
  enabled: boolean;
  code: string;
  links: { web: string; telegram: string | null; whatsapp: string | null };
  rules: { referrer: string; referee: string | null };
  stats: { invited: number; paid: number; earnedKobo: number };
  items: { email: string; joinedAt: string; status: "pending" | "earned" | "settled"; rewardKobo: number }[];
  page: number;
  totalPages: number;
};

const statusText = { pending: "Pending", earned: "Earned", settled: "Not eligible" } as const;
const statusStyle = {
  pending: "bg-amber-500/10 text-amber-600",
  earned: "bg-green-500/10 text-green-600",
  settled: "bg-zinc-500/10 text-muted",
} as const;

function LinkRow({ icon, label, url, tint }: { icon: typeof GiftIcon; label: string; url: string; tint: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border bg-background p-3">
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${tint}`}>
        <HugeiconsIcon icon={icon} size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold">{label}</p>
        <p className="truncate text-xs text-muted">{url}</p>
      </div>
      <CopyButton text={url} label="Copy link" />
    </div>
  );
}

function ReferralsView() {
  const [page, setPage] = useState(1);
  const { data, isPending } = useQuery({
    queryKey: ["referrals", page],
    queryFn: async () => {
      const res = await fetch(`/api/referrals?page=${page}`);
      if (!res.ok) throw new Error("Could not load your referrals");
      return res.json() as Promise<Referrals>;
    },
  });

  if (isPending) return <p className="text-muted">Loading…</p>;
  if (!data) return <p className="text-muted">Could not load your referrals. Refresh to try again.</p>;

  return (
    <div className="max-w-3xl">
      <h1 className="text-3xl font-bold tracking-tight">Refer &amp; earn</h1>
      {data.enabled ? (
        <p className="mt-2 text-muted">
          {data.rules.referrer} {data.rules.referee}
        </p>
      ) : (
        <p className="mt-2 rounded-2xl bg-amber-500/10 px-4 py-3 text-sm text-amber-700">
          Referral rewards are paused right now. Your code still works, but invites won&apos;t earn a bonus until they&apos;re back on.
        </p>
      )}

      <div className="mt-8 rounded-3xl border border-border bg-surface p-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">Your referral code</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <p className="font-mono text-3xl font-bold tracking-[0.2em]">{data.code}</p>
          <CopyButton text={data.code} label="Copy code" />
        </div>
        <p className="mt-2 text-xs text-muted">
          Friends can enter it when they sign up on the website or in our bots, or just open one of your links below.
        </p>
        <div className="mt-5 space-y-2">
          <LinkRow icon={GiftIcon} label="Website link" url={data.links.web} tint="bg-brand/15 text-brand" />
          {data.links.telegram && <LinkRow icon={TelegramIcon} label="Telegram bot link" url={data.links.telegram} tint="bg-sky-500/10 text-sky-500" />}
          {data.links.whatsapp && <LinkRow icon={WhatsappIcon} label="WhatsApp bot link" url={data.links.whatsapp} tint="bg-green-500/10 text-green-500" />}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-3 gap-3">
        {[
          { label: "Invited", value: data.stats.invited.toLocaleString() },
          { label: "Rewarded", value: data.stats.paid.toLocaleString() },
          { label: "Earned", value: formatNaira(data.stats.earnedKobo) },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border border-border p-4">
            <p className="text-xs text-muted">{s.label}</p>
            <p className="mt-1 text-xl font-bold tabular-nums">{s.value}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-10 text-lg font-bold">People you invited</h2>
      <div className="mt-3 overflow-hidden rounded-3xl border border-border">
        {data.items.length === 0 && (
          <div className="flex flex-col items-center gap-2 p-8 text-center text-muted">
            <HugeiconsIcon icon={UserAdd01Icon} size={22} />
            <p className="text-sm">No one yet. Share your link to start earning.</p>
          </div>
        )}
        {data.items.map((r, i) => (
          <div key={`${r.email}-${i}`} className="flex items-center justify-between gap-4 border-b border-border px-5 py-4 last:border-b-0">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{r.email}</p>
              <p className="mt-0.5 text-xs text-muted">Joined {new Date(r.joinedAt).toLocaleDateString("en-NG", { dateStyle: "medium" })}</p>
            </div>
            <div className="shrink-0 text-right">
              {r.status === "earned" && <p className="text-sm font-bold text-green-600">+{formatNaira(r.rewardKobo)}</p>}
              <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusStyle[r.status]}`}>{statusText[r.status]}</span>
            </div>
          </div>
        ))}
      </div>

      {data.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-full border border-border px-4 py-2 disabled:opacity-40">
            Previous
          </button>
          <span className="text-muted">
            Page {page} of {data.totalPages}
          </span>
          <button type="button" disabled={page >= data.totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-full border border-border px-4 py-2 disabled:opacity-40">
            Next
          </button>
        </div>
      )}
    </div>
  );
}

export default function ReferralsPage() {
  return <RequireAuth>{() => <ReferralsView />}</RequireAuth>;
}
