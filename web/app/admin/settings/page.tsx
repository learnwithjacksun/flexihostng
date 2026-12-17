"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Card, PageHeader, inputCls, smallBtn } from "@/components/admin/ui";
import { Toggle } from "@/components/ui/filters";
import Select from "@/components/ui/select";
import { adminStatusKey } from "@/components/admin/unlock-gate";
import { api } from "@/lib/api-client";

type ApiSettings = { enabled: boolean; rateLimitPerMin: number };

/** Developer API: switch it off for everyone, and set how many requests each key may make per minute. */
function ApiSettingsCard() {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ["admin-api-settings"], queryFn: () => api<ApiSettings>("/api/admin/settings/api") });
  return data ? <ApiSettingsForm key={`${data.enabled}-${data.rateLimitPerMin}`} initial={data} onSaved={() => queryClient.invalidateQueries({ queryKey: ["admin-api-settings"] })} /> : null;
}

function ApiSettingsForm({ initial, onSaved }: { initial: ApiSettings; onSaved: () => void }) {
  const [enabled, setEnabled] = useState(initial.enabled);
  const [limit, setLimit] = useState(String(initial.rateLimitPerMin));
  const save = useMutation({
    mutationFn: () => api("/api/admin/settings/api", { enabled, rateLimitPerMin: Number(limit) }, "PATCH"),
    onSuccess: () => {
      toast.success("API settings saved");
      onSaved();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const n = Number(limit);
  const valid = Number.isInteger(n) && n >= 10 && n <= 10_000;
  return (
    <Card className="mt-5">
      <p className="text-lg font-bold">Developer API</p>
      <p className="mt-1 text-sm text-muted">
        Users create API keys on their Developers page. Turning the API off makes every key answer &quot;temporarily unavailable&quot; until you turn it back on.
      </p>
      <div className="mt-5 space-y-4">
        <Toggle on={enabled} onChange={setEnabled} label={enabled ? "API is on" : "API is off for everyone"} />
        <div>
          <label htmlFor="api-rate" className="mb-2 block text-sm font-medium">Requests per minute, per key</label>
          <input id="api-rate" inputMode="numeric" value={limit} onChange={(e) => setLimit(e.target.value.replace(/\D/g, ""))} className={`${inputCls} max-w-40`} />
          {!valid && <p className="mt-1 px-1 text-xs text-red-500">Between 10 and 10,000.</p>}
        </div>
        <button type="button" disabled={!valid || save.isPending} onClick={() => save.mutate()} className="rounded-full bg-ink px-6 py-3 text-sm font-semibold text-ink-foreground disabled:opacity-50">
          {save.isPending ? "Saving…" : "Save API settings"}
        </button>
      </div>
    </Card>
  );
}

type FxRow = {
  currency: string;
  mode: "manual" | "live";
  manualRate: number | null;
  liveRate: number | null;
  liveUpdatedAt: string | null;
  /** The rate in use right now (null: none, so that currency's items are hidden). */
  rate: number | null;
  providers: string[];
};

const naira = (n: number) => `₦${n.toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;

/** NGN per 1 unit of each currency a provider prices in: a fixed rate, or the live market rate. */
function ExchangeRatesCard() {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ["admin-fx"], queryFn: () => api<{ items: FxRow[] }>("/api/admin/settings/fx") });
  return (
    <Card className="mt-5">
      <p className="text-lg font-bold">Exchange rates</p>
      <p className="mt-1 text-sm text-muted">
        Providers that price in another currency (most SMM panels use USD) are converted to naira with these rates, before your markup.
        They apply everywhere: the website, both bots and the developer API. The live rate comes from open.er-api.com and updates daily.
      </p>
      <div className="mt-5 space-y-4">
        {!data && <p className="text-sm text-muted">Loading…</p>}
        {data?.items.map((r) => (
          <FxRowForm key={`${r.currency}-${r.mode}-${r.manualRate}`} row={r} onSaved={() => queryClient.invalidateQueries({ queryKey: ["admin-fx"] })} />
        ))}
      </div>
    </Card>
  );
}

function FxRowForm({ row, onSaved }: { row: FxRow; onSaved: () => void }) {
  const [live, setLive] = useState(row.mode === "live");
  const [rate, setRate] = useState(row.manualRate ? String(row.manualRate) : "");
  const n = Number(rate);
  const rateValid = rate !== "" && Number.isFinite(n) && n > 0 && n <= 10_000_000;
  const changed = live !== (row.mode === "live") || (rateValid && n !== row.manualRate);
  const save = useMutation({
    mutationFn: () =>
      api("/api/admin/settings/fx", { rates: { [row.currency]: { mode: live ? "live" : "manual", ...(rateValid ? { rate: n } : {}) } } }, "PATCH"),
    onSuccess: () => {
      toast.success(`${row.currency} rate saved`);
      onSaved();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <div className="rounded-2xl border border-border p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-bold">
          1 {row.currency} = {row.rate ? naira(row.rate) : <span className="text-red-500">no rate</span>}
          <span className="ml-2 text-xs font-normal text-muted">{row.mode === "live" ? "live" : "manual"}</span>
        </p>
        <p className="text-xs text-muted">{row.providers.length ? `Used by ${row.providers.join(", ")}` : "Not used by any provider yet"}</p>
      </div>
      {!row.rate && <p className="mt-1 text-xs text-red-500">Items from providers in {row.currency} are hidden until a rate is available.</p>}
      <div className="mt-4 space-y-3">
        <Toggle on={live} onChange={setLive} label={live ? "Use the live market rate" : "Use my fixed rate"} />
        <p className="text-xs text-muted">
          Live rate now: {row.liveRate ? `${naira(row.liveRate)}${row.liveUpdatedAt ? ` (updated ${new Date(row.liveUpdatedAt).toLocaleDateString("en-NG")})` : ""}` : "unavailable"}
          {live && " · If the live rate is unavailable, your fixed rate is used."}
        </p>
        <div>
          <label htmlFor={`fx-${row.currency}`} className="mb-2 block text-sm font-medium">
            Fixed rate (₦ per 1 {row.currency}){live && " (fallback)"}
          </label>
          <input
            id={`fx-${row.currency}`}
            inputMode="decimal"
            value={rate}
            onChange={(e) => setRate(e.target.value.replace(/[^\d.]/g, ""))}
            className={`${inputCls} max-w-40`}
          />
          {!live && !rateValid && <p className="mt-1 px-1 text-xs text-red-500">Enter a rate above 0.</p>}
        </div>
        <button
          type="button"
          disabled={!changed || (!live && !rateValid) || save.isPending}
          onClick={() => save.mutate()}
          className={smallBtn}
        >
          {save.isPending ? "Saving…" : `Save ${row.currency} rate`}
        </button>
      </div>
    </div>
  );
}

type ReferralSettings = {
  enabled: boolean;
  trigger: "signup" | "topup" | "first_purchase";
  referrerBonusNaira: number;
  refereeBonusNaira: number;
  minTopupNaira: number;
};

/** Referral programme: when the referrer is paid, and how much each side gets. */
function ReferralsCard() {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ["admin-referrals"], queryFn: () => api<ReferralSettings>("/api/admin/settings/referrals") });
  return data ? (
    <ReferralsForm key={JSON.stringify(data)} initial={data} onSaved={() => queryClient.invalidateQueries({ queryKey: ["admin-referrals"] })} />
  ) : null;
}

const wholeNaira = (v: string, max: number) => {
  const n = Number(v);
  return v !== "" && Number.isInteger(n) && n >= 0 && n <= max;
};

function ReferralsForm({ initial, onSaved }: { initial: ReferralSettings; onSaved: () => void }) {
  const [enabled, setEnabled] = useState(initial.enabled);
  const [trigger, setTrigger] = useState(initial.trigger);
  const [referrer, setReferrer] = useState(String(initial.referrerBonusNaira));
  const [referee, setReferee] = useState(String(initial.refereeBonusNaira));
  const [minTopup, setMinTopup] = useState(String(initial.minTopupNaira));
  const valid = wholeNaira(referrer, 100_000) && wholeNaira(referee, 100_000) && wholeNaira(minTopup, 10_000_000);
  const save = useMutation({
    mutationFn: () =>
      api(
        "/api/admin/settings/referrals",
        { enabled, trigger, referrerBonusNaira: Number(referrer), refereeBonusNaira: Number(referee), minTopupNaira: Number(minTopup) },
        "PATCH",
      ),
    onSuccess: () => {
      toast.success("Referral settings saved");
      onSaved();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const digits = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => set(e.target.value.replace(/\D/g, ""));
  return (
    <Card className="mt-5">
      <p className="text-lg font-bold">Referrals</p>
      <p className="mt-1 text-sm text-muted">
        Every user gets a referral code and links on their Refer &amp; earn page. Only brand-new accounts can be referred, and each one pays its referrer
        at most once. Changes apply to rewards paid from now on.
      </p>
      <div className="mt-5 space-y-4">
        <Toggle on={enabled} onChange={setEnabled} label={enabled ? "Referrals are on" : "Referrals are off: codes are ignored and nothing is paid"} />
        <div>
          <p className="mb-2 text-sm font-medium">Pay the referrer when the invited person…</p>
          <Select
            aria-label="When the referrer is paid"
            value={trigger}
            onChange={(v) => setTrigger(v as ReferralSettings["trigger"])}
            options={[
              { value: "signup", label: "Signs up (easiest to abuse with fake accounts)" },
              { value: "topup", label: "Tops up their wallet (with a minimum)" },
              { value: "first_purchase", label: "Makes their first purchase" },
            ]}
          />
        </div>
        {trigger === "topup" && (
          <div>
            <label htmlFor="ref-min" className="mb-2 block text-sm font-medium">Minimum top-up (₦)</label>
            <input id="ref-min" inputMode="numeric" value={minTopup} onChange={digits(setMinTopup)} className={`${inputCls} max-w-40`} />
            <p className="mt-1 px-1 text-xs text-muted">The first top-up of at least this amount pays the referrer. 0 means any top-up.</p>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="ref-referrer" className="mb-2 block text-sm font-medium">Referrer bonus (₦)</label>
            <input id="ref-referrer" inputMode="numeric" value={referrer} onChange={digits(setReferrer)} className={`${inputCls} max-w-40`} />
            <p className="mt-1 px-1 text-xs text-muted">Paid to the person who shared the code. 0 pays nothing.</p>
          </div>
          <div>
            <label htmlFor="ref-referee" className="mb-2 block text-sm font-medium">Welcome bonus (₦)</label>
            <input id="ref-referee" inputMode="numeric" value={referee} onChange={digits(setReferee)} className={`${inputCls} max-w-40`} />
            <p className="mt-1 px-1 text-xs text-muted">Extra for the new user, on top of the sign-up bonus. 0 for none.</p>
          </div>
        </div>
        {!valid && <p className="px-1 text-xs text-red-500">Bonuses are whole naira up to ₦100,000; the minimum top-up up to ₦10,000,000.</p>}
        <button type="button" disabled={!valid || save.isPending} onClick={() => save.mutate()} className="rounded-full bg-ink px-6 py-3 text-sm font-semibold text-ink-foreground disabled:opacity-50">
          {save.isPending ? "Saving…" : "Save referral settings"}
        </button>
      </div>
    </Card>
  );
}

type BonusSettings = { amountNaira: number };

/** Wallet credit every new account starts with. 0 switches the sign-up bonus off. */
function SignupBonusCard() {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ["admin-signup-bonus"], queryFn: () => api<BonusSettings>("/api/admin/settings/signup-bonus") });
  return data ? <SignupBonusForm key={data.amountNaira} initial={data} onSaved={() => queryClient.invalidateQueries({ queryKey: ["admin-signup-bonus"] })} /> : null;
}

function SignupBonusForm({ initial, onSaved }: { initial: BonusSettings; onSaved: () => void }) {
  const [amount, setAmount] = useState(String(initial.amountNaira));
  const save = useMutation({
    mutationFn: () => api("/api/admin/settings/signup-bonus", { amountNaira: Number(amount) }, "PATCH"),
    onSuccess: () => {
      toast.success("Sign-up bonus saved");
      onSaved();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const n = Number(amount);
  const valid = amount !== "" && Number.isInteger(n) && n >= 0 && n <= 100_000;
  return (
    <Card className="mt-5">
      <p className="text-lg font-bold">Sign-up bonus</p>
      <p className="mt-1 text-sm text-muted">
        Every new account is credited this amount in its wallet the moment it&apos;s created, and sees a celebration pop-up. Set it to 0 to turn the bonus off. It only affects accounts created after you save.
      </p>
      <div className="mt-5 space-y-4">
        <div>
          <label htmlFor="signup-bonus" className="mb-2 block text-sm font-medium">Bonus amount (₦)</label>
          <input id="signup-bonus" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} className={`${inputCls} max-w-40`} />
          {!valid && <p className="mt-1 px-1 text-xs text-red-500">Between 0 and 100,000.</p>}
        </div>
        <button type="button" disabled={!valid || save.isPending || amount === String(initial.amountNaira)} onClick={() => save.mutate()} className="rounded-full bg-ink px-6 py-3 text-sm font-semibold text-ink-foreground disabled:opacity-50">
          {save.isPending ? "Saving…" : "Save bonus"}
        </button>
      </div>
    </Card>
  );
}

export default function AdminSettings() {
  const queryClient = useQueryClient();

  const lock = useMutation({
    mutationFn: () => api("/api/admin/unlock", undefined, "DELETE"),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminStatusKey }),
  });

  return (
    <div className="max-w-xl">
      <PageHeader
        title="Settings"
        subtitle="Admin security and platform settings. Signed-in admins must also enter a 5-digit code we email to them to open the dashboard."
      />

      <Card>
        <p className="text-lg font-bold">Lock the dashboard</p>
        <p className="mt-1 text-sm text-muted">
          Unlocked sessions last 8 hours. Lock now if you&apos;re stepping away from a shared device. Next time you open the dashboard we&apos;ll email you a new code.
        </p>
        <button type="button" disabled={lock.isPending} onClick={() => lock.mutate()} className={`${smallBtn} mt-4`}>
          Lock now
        </button>
      </Card>

      <ExchangeRatesCard />
      <SignupBonusCard />
      <ReferralsCard />
      <ApiSettingsCard />
    </div>
  );
}
