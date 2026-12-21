"use client";

import { Suspense, use, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { Badge, Card, smallBtn, when } from "@/components/admin/ui";
import { DataTable, FilterBar, toQuery } from "@/components/admin/data-table";
import OrdersTable from "@/components/admin/orders-tab";
import CopyButton from "@/components/ui/copy-button";
import { Toggle } from "@/components/ui/filters";
import { api } from "@/lib/api-client";
import { formatNaira } from "@/lib/money";
import { useMe } from "@/lib/use-me";
import { txColumns, txFilters, type TxResp } from "@/components/admin/tx-columns";

type Detail = {
  user: { id: string; email: string; phone: string | null; balance: number; role: string; suspended: boolean; createdAt: string };
  referral?: {
    code: string | null;
    referredBy: { id: string; email: string } | null;
    rewardKobo: number | null;
    invited: number;
    partner: boolean;
    partnerCommissionPercent: number | null;
    partnerTopupBonusPercent: number | null;
    partnerLockedBonusNaira: number | null;
    partnerUnlockTargetNaira: number | null;
    commissionEarnedKobo: number;
    bonusesUnlocked: number;
    lockedBonus: { kobo: number; targetKobo: number; progressKobo: number; basis: "spend" | "topup" } | null;
  };
  stats: { totalTopups: number; topupCount: number; totalSpent: number; orderCount: number };
  api: {
    enabled: boolean;
    activeKeys: number;
    webhook: { url: string; enabled: boolean; disabledReason: string | null; lastSuccessAt: string | null } | null;
  };
};

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card className="!p-4 sm:!p-5">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 break-words text-base font-bold sm:text-xl">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    </Card>
  );
}

/** Credit / debit a user's wallet. Debits can't take the balance below zero. */
function BalancePanel({ user, onDone }: { user: Detail["user"]; onDone: () => void }) {
  const [mode, setMode] = useState<"credit" | "debit">("credit");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState(false);

  const naira = Number(amount);
  const kobo = Math.round(naira * 100);
  const after = user.balance + (mode === "credit" ? kobo : -kobo);
  const tooMuch = mode === "debit" && kobo > user.balance;
  const valid = naira > 0 && note.trim().length >= 3 && !tooMuch;

  const adjust = useMutation({
    mutationFn: () => api(`/api/admin/users/${user.id}/balance`, { amountNaira: mode === "credit" ? naira : -naira, note }),
    onSuccess: () => {
      toast.success(mode === "credit" ? "Wallet credited" : "Wallet debited");
      setAmount("");
      setNote("");
      setConfirming(false);
      onDone();
    },
    onError: (e: Error) => {
      toast.error(e.message);
      setConfirming(false);
    },
  });

  return (
    <Card>
      <p className="text-lg font-bold">Adjust balance</p>
      <p className="mt-1 text-xs text-muted">Recorded as a transaction for the user and in the admin activity log.</p>

      <div className="mt-4 inline-flex rounded-full border border-border bg-background p-1" role="tablist">
        {(["credit", "debit"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => {
              setMode(m);
              setConfirming(false);
            }}
            className={`rounded-full px-5 py-1.5 text-sm font-semibold capitalize transition ${
              mode === m ? (m === "credit" ? "bg-green-600 text-white" : "bg-red-500 text-white") : "text-muted"
            }`}
          >
            {m}
          </button>
        ))}
      </div>

      <div className="mt-4 space-y-3">
        <div className="flex items-center rounded-full border border-border bg-background focus-within:border-brand">
          <span className="select-none pl-5 pr-2 text-muted">₦</span>
          <input
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value.replace(/[^\d.]/g, ""));
              setConfirming(false);
            }}
            inputMode="decimal"
            placeholder="Amount"
            aria-label="Amount in naira"
            className="min-w-0 flex-1 bg-transparent py-2.5 pr-4 text-sm outline-none"
          />
        </div>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Reason (required, e.g. Manual refund for order X)"
          aria-label="Reason"
          maxLength={200}
          className="w-full rounded-full border border-border bg-background px-5 py-2.5 text-sm outline-none focus:border-brand"
        />
      </div>

      {naira > 0 && (
        <p className={`mt-3 px-1 text-xs ${tooMuch ? "text-red-500" : "text-muted"}`}>
          {tooMuch
            ? "A debit can't be more than the current balance."
            : `Balance will change from ${formatNaira(user.balance)} to ${formatNaira(after)}.`}
        </p>
      )}

      {!confirming ? (
        <button
          type="button"
          disabled={!valid}
          onClick={() => setConfirming(true)}
          className="mt-4 rounded-full bg-ink px-6 py-2.5 text-sm font-semibold text-ink-foreground disabled:opacity-50"
        >
          {mode === "credit" ? "Credit wallet" : "Debit wallet"}
        </button>
      ) : (
        <div className="mt-4 rounded-2xl border border-border bg-background p-4">
          <p className="text-sm">
            {mode === "credit" ? "Credit" : "Debit"} <b>{formatNaira(kobo)}</b> {mode === "credit" ? "to" : "from"} <b>{user.email}</b>?
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={adjust.isPending}
              onClick={() => adjust.mutate()}
              className={`rounded-full px-5 py-2 text-sm font-semibold text-white disabled:opacity-60 ${mode === "credit" ? "bg-green-600" : "bg-red-500"}`}
            >
              {adjust.isPending ? "Working…" : `Confirm ${mode}`}
            </button>
            <button type="button" onClick={() => setConfirming(false)} className={smallBtn}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </Card>
  );
}

/** Developer API access: per-user switch, key count with "revoke all", and the webhook status. */
function ApiPanel({ user, api: info, onDone }: { user: Detail["user"]; api: Detail["api"]; onDone: () => void }) {
  const toggle = useMutation({
    mutationFn: () => api(`/api/admin/users/${user.id}`, { apiEnabled: !info.enabled }, "PATCH"),
    onSuccess: () => {
      toast.success(info.enabled ? "API access turned off" : "API access turned on");
      onDone();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const revokeAll = useMutation({
    mutationFn: () => api<{ revoked: number }>(`/api/admin/users/${user.id}/api-keys`, undefined, "DELETE"),
    onSuccess: (d) => {
      toast.success(`${d.revoked} key${d.revoked === 1 ? "" : "s"} revoked`);
      onDone();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <p className="text-lg font-bold">Developer API</p>
        {info.enabled ? <Badge tone="green">Allowed</Badge> : <Badge tone="red">Blocked</Badge>}
      </div>
      <p className="mt-1 text-sm text-muted">
        {info.activeKeys} active key{info.activeKeys === 1 ? "" : "s"}
        {info.webhook ? " · webhook set up" : " · no webhook"}
      </p>
      {info.webhook && (
        <div className="mt-3 rounded-2xl bg-surface p-3 text-xs">
          <p className="break-all font-mono">{info.webhook.url}</p>
          <p className="mt-1 text-muted">
            {info.webhook.enabled ? "Sending" : "Paused"} · last delivered {info.webhook.lastSuccessAt ? when(info.webhook.lastSuccessAt) : "never"}
          </p>
          {info.webhook.disabledReason && <p className="mt-1 text-amber-600">{info.webhook.disabledReason}</p>}
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={toggle.isPending}
          onClick={() => confirm(`${info.enabled ? "Block" : "Allow"} API access for ${user.email}?`) && toggle.mutate()}
          className={`${smallBtn} ${info.enabled ? "text-red-500" : ""}`}
        >
          {info.enabled ? "Block API access" : "Allow API access"}
        </button>
        <button
          type="button"
          disabled={revokeAll.isPending || info.activeKeys === 0}
          onClick={() => confirm(`Revoke all ${info.activeKeys} API keys of ${user.email}? They stop working immediately.`) && revokeAll.mutate()}
          className={smallBtn}
        >
          Revoke all keys
        </button>
      </div>
    </Card>
  );
}

function UserTransactions({ userId }: { userId: string }) {
  const [f, setF] = useState<Record<string, string>>({ type: "", status: "", from: "", to: "" });
  const [page, setPage] = useState(1);
  const set = (k: string, v: string) => {
    setF((x) => ({ ...x, [k]: v }));
    setPage(1);
  };
  const { data, isPending } = useQuery({
    queryKey: ["admin-transactions", "user", userId, f, page],
    queryFn: () => api<TxResp>(`/api/admin/transactions?${toQuery({ ...f, userId, page })}`),
    placeholderData: (prev) => prev,
  });

  return (
    <div>
      <FilterBar values={f} onChange={set} filters={txFilters.filter((x) => x.key !== "gateway")} />
      <DataTable
        columns={txColumns(false)}
        rows={data?.items}
        rowKey={(t) => t.id}
        loading={isPending}
        empty="No transactions yet."
        page={page}
        totalPages={data?.totalPages ?? 1}
        total={data?.total}
        pageSize={data?.pageSize}
        onPage={setPage}
      />
    </div>
  );
}

type ReferralDefaults = { commissionPercent: number; firstTopupBonusPercent: number; influencerBonusNaira: number; influencerUnlockNaira: number; unlockBasis: "spend" | "topup" };

/**
 * Influencer: people who sign up with this user's code get the locked bonus. Their own amounts override the
 * defaults from Settings → Bonuses & referrals; an empty field uses the default (shown as the placeholder).
 */
function InfluencerPanel({ userId, referral, onDone }: { userId: string; referral: NonNullable<Detail["referral"]>; onDone: () => void }) {
  const { data: d } = useQuery({ queryKey: ["admin-referrals"], queryFn: () => api<ReferralDefaults>("/api/admin/settings/referrals") });
  const show = (v: number | null) => (v === null ? "" : String(v));
  const initial = {
    commission: show(referral.partnerCommissionPercent),
    bonus: show(referral.partnerLockedBonusNaira),
    target: show(referral.partnerUnlockTargetNaira),
    topup: show(referral.partnerTopupBonusPercent),
  };
  const [v, setV] = useState(initial);
  const field = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setV((x) => ({ ...x, [k]: e.target.value.replace(k === "commission" || k === "topup" ? /[^\d.]/g : /\D/g, "") }));
  const pctOk = (s: string, max: number) => s === "" || (/^\d+(\.\d{1,2})?$/.test(s) && Number(s) <= max);
  const valid = pctOk(v.commission, 50) && pctOk(v.topup, 100) && Number(v.bonus || 0) <= 1_000_000 && Number(v.target || 0) <= 100_000_000;
  const changed = JSON.stringify(v) !== JSON.stringify(initial);
  const nul = (s: string) => (s === "" ? null : Number(s));

  const patch = useMutation({
    mutationFn: (body: Record<string, unknown>) => api(`/api/admin/users/${userId}`, body, "PATCH"),
    onSuccess: () => {
      toast.success("Saved");
      onDone();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const saveRates = () =>
    patch.mutate({
      partnerCommissionPercent: nul(v.commission),
      partnerLockedBonusNaira: nul(v.bonus),
      partnerUnlockTargetNaira: nul(v.target),
      partnerTopupBonusPercent: nul(v.topup),
    });

  const input = (k: keyof typeof v, label: string, unit: "₦" | "%", placeholder: string | undefined) => (
    <div>
      <label htmlFor={`inf-${k}`} className="mb-1.5 block text-xs font-medium">{label}</label>
      <div className="flex items-center rounded-full border border-border bg-surface text-sm focus-within:border-brand">
        {unit === "₦" && <span className="select-none pl-4 text-muted">₦</span>}
        <input
          id={`inf-${k}`}
          inputMode={unit === "%" ? "decimal" : "numeric"}
          value={v[k]}
          onChange={field(k)}
          placeholder={placeholder ? `Default: ${placeholder}` : "Default"}
          className={`min-w-0 flex-1 bg-transparent py-2 outline-none placeholder:text-muted/70 ${unit === "₦" ? "pl-1.5 pr-4" : "pl-4"}`}
        />
        {unit === "%" && <span className="select-none pr-4 text-muted">%</span>}
      </div>
    </div>
  );

  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <p className="text-lg font-bold">Influencer</p>
        <Toggle
          on={referral.partner}
          onChange={(on) => patch.mutate({ partner: on })}
          label={referral.partner ? "Yes" : "No"}
        />
      </div>
      <p className="mt-1 text-xs text-muted">
        {referral.partner
          ? "People who sign up with their code get the locked influencer bonus instead of the normal welcome bonus."
          : "Turn on for influencers and promoters: people who use their code get a locked bonus. You can also give anyone a custom commission below."}
      </p>

      {referral.code && (
        <div className="mt-4 flex items-center justify-between gap-2 rounded-2xl bg-surface px-4 py-2.5">
          <div>
            <p className="text-xs text-muted">Their code</p>
            <p className="font-mono text-base font-bold tracking-widest">{referral.code}</p>
          </div>
          <CopyButton text={referral.code} variant="icon" />
        </div>
      )}

      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        {[
          ["Invited", referral.invited.toLocaleString()],
          ["Unlocked", referral.bonusesUnlocked.toLocaleString()],
          ["Earned", formatNaira(referral.commissionEarnedKobo)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-border p-2">
            <p className="text-sm font-bold">{value}</p>
            <p className="text-[11px] text-muted">{label}</p>
          </div>
        ))}
      </div>

      <div className="mt-5 space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">Their own amounts</p>
        {input("commission", "Their commission", "%", d ? `${d.commissionPercent}%` : undefined)}
        {referral.partner && (
          <div className="grid grid-cols-2 gap-3">
            {input("bonus", "Bonus for people they invite", "₦", d ? formatNaira(d.influencerBonusNaira * 100) : undefined)}
            {input("target", `Unlocks after (${d?.unlockBasis === "topup" ? "deposited" : "spent"})`, "₦", d ? formatNaira(d.influencerUnlockNaira * 100) : undefined)}
          </div>
        )}
        {input("topup", "Extra on their invitees' first top-up", "%", d ? `${d.firstTopupBonusPercent}%` : undefined)}
        {!valid && <p className="px-1 text-xs text-red-500">Commission up to 50%, top-up bonus up to 100% (2 decimals at most).</p>}
        <div className="flex gap-2">
          <button type="button" disabled={!valid || !changed || patch.isPending} onClick={saveRates} className={smallBtn}>
            {patch.isPending ? "Saving…" : "Save amounts"}
          </button>
          {changed && (
            <button type="button" onClick={() => setV(initial)} className="text-xs font-semibold text-muted hover:text-foreground">
              Discard
            </button>
          )}
        </div>
      </div>
    </Card>
  );
}

function UserDetails({ id }: { id: string }) {
  const queryClient = useQueryClient();
  const { data: me } = useMe();
  const [tab, setTab] = useState<"orders" | "transactions">("transactions");

  const { data, isPending, error } = useQuery({
    queryKey: ["admin-user", id],
    queryFn: () => api<Detail>(`/api/admin/users/${id}`),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-user", id] });
    queryClient.invalidateQueries({ queryKey: ["admin-transactions"] });
    queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
  };

  const patch = useMutation({
    mutationFn: (body: Record<string, unknown>) => api(`/api/admin/users/${id}`, body, "PATCH"),
    onSuccess: () => {
      toast.success("Updated");
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isPending) return <p className="text-muted">Loading…</p>;
  if (error || !data) return <p className="text-muted">User not found.</p>;
  const { user: u, stats } = data;
  const isSelf = me?.email === u.email;

  return (
    <div>
      <Link href="/admin/users" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
        <HugeiconsIcon icon={ArrowLeft01Icon} size={14} />
        All users
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="break-all text-2xl font-bold tracking-tight">{u.email}</h1>
            <CopyButton text={u.email} variant="icon" />
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
            {u.phone ?? "No phone number"}
            <span>·</span>
            Joined {when(u.createdAt)}
          </p>
          {data.referral && (
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
              {data.referral.referredBy ? (
                <>
                  Referred by{" "}
                  <Link href={`/admin/users/${data.referral.referredBy.id}`} className="font-medium text-foreground underline">
                    {data.referral.referredBy.email}
                  </Link>
                  {data.referral.rewardKobo !== null && <span>(referrer paid {formatNaira(data.referral.rewardKobo)})</span>}
                </>
              ) : (
                "Not referred"
              )}
              <span>·</span>
              Invited {data.referral.invited.toLocaleString()}
              {data.referral.code && <span>· code {data.referral.code}</span>}
              {data.referral.lockedBonus && (
                <span>
                  · 🔒 {formatNaira(data.referral.lockedBonus.kobo)} bonus: {formatNaira(data.referral.lockedBonus.progressKobo)} of{" "}
                  {formatNaira(data.referral.lockedBonus.targetKobo)} {data.referral.lockedBonus.basis === "spend" ? "spent" : "deposited"}
                </span>
              )}
            </p>
          )}
          <div className="mt-2 flex gap-2">
            {u.role === "admin" && <Badge tone="brand">Admin</Badge>}
            {u.suspended ? <Badge tone="red">Suspended</Badge> : <Badge tone="green">Active</Badge>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={isSelf || patch.isPending}
            title={isSelf ? "You can't change your own role" : undefined}
            onClick={() => confirm(`${u.role === "admin" ? "Remove admin access from" : "Make admin:"} ${u.email}?`) && patch.mutate({ role: u.role === "admin" ? "user" : "admin" })}
            className={smallBtn}
          >
            {u.role === "admin" ? "Remove admin" : "Make admin"}
          </button>
          <button
            type="button"
            disabled={isSelf || patch.isPending}
            title={isSelf ? "You can't suspend yourself" : undefined}
            onClick={() => confirm(`${u.suspended ? "Unsuspend" : "Suspend"} ${u.email}?`) && patch.mutate({ suspended: !u.suspended })}
            className={`${smallBtn} ${u.suspended ? "" : "text-red-500"}`}
          >
            {u.suspended ? "Unsuspend" : "Suspend"}
          </button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat label="Wallet balance" value={formatNaira(u.balance)} />
        <Stat label="Total top-ups" value={formatNaira(stats.totalTopups)} hint={`${stats.topupCount} payments`} />
        <Stat label="Total spent" value={formatNaira(stats.totalSpent)} hint="Excludes refunded orders" />
        <Stat label="Orders" value={stats.orderCount.toLocaleString()} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[22rem_1fr]">
        <div className="space-y-6">
          <BalancePanel user={u} onDone={refresh} />
          <ApiPanel user={u} api={data.api} onDone={refresh} />
          {data.referral && (
            <InfluencerPanel
              key={JSON.stringify(data.referral)}
              userId={u.id}
              referral={data.referral}
              onDone={refresh}
            />
          )}
        </div>

        <div className="min-w-0">
          <div className="mb-4 inline-flex rounded-full border border-border bg-surface p-1" role="tablist">
            {(["transactions", "orders"] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={`rounded-full px-5 py-1.5 text-sm font-semibold capitalize transition ${tab === t ? "bg-ink text-ink-foreground" : "text-muted"}`}
              >
                {t}
              </button>
            ))}
          </div>
          {tab === "transactions" ? <UserTransactions userId={u.id} /> : <OrdersTable userId={u.id} />}
        </div>
      </div>
    </div>
  );
}

function Route({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <UserDetails id={id} />;
}

export default function AdminUserPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <Route params={params} />
    </Suspense>
  );
}
