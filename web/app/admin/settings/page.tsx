"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import { Add01Icon, ArrowDown01Icon, ArrowUp01Icon, Delete02Icon } from "@hugeicons/core-free-icons";
import ChannelIcon from "@/components/channel-icon";
import { Card, PageHeader, inputCls, smallBtn } from "@/components/admin/ui";
import { Toggle } from "@/components/ui/filters";
import Select from "@/components/ui/select";
import { adminStatusKey } from "@/components/admin/unlock-gate";
import { api } from "@/lib/api-client";
import { CHANNEL_INFO, CHANNEL_TYPES, MAX_CHANNELS, botHref, channelHref, type Channel, type ChannelType } from "@/lib/channels";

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
  commissionPercent: number;
  commissionBasis: "topup" | "purchase";
  commissionDays: number;
  commissionCapNaira: number;
  firstTopupBonusPercent: number;
  firstTopupBonusCapNaira: number;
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
/** Up to 2 decimals, 0 to max. */
const percentOk = (v: string, max: number) => {
  const n = Number(v);
  return v !== "" && /^\d+(\.\d{1,2})?$/.test(v) && n >= 0 && n <= max;
};

function ReferralsForm({ initial, onSaved }: { initial: ReferralSettings; onSaved: () => void }) {
  const [enabled, setEnabled] = useState(initial.enabled);
  const [trigger, setTrigger] = useState(initial.trigger);
  const [referrer, setReferrer] = useState(String(initial.referrerBonusNaira));
  const [referee, setReferee] = useState(String(initial.refereeBonusNaira));
  const [minTopup, setMinTopup] = useState(String(initial.minTopupNaira));
  const [commission, setCommission] = useState(String(initial.commissionPercent));
  const [basis, setBasis] = useState(initial.commissionBasis);
  const [days, setDays] = useState(String(initial.commissionDays));
  const [cap, setCap] = useState(String(initial.commissionCapNaira));
  const [topupBonus, setTopupBonus] = useState(String(initial.firstTopupBonusPercent));
  const [topupBonusCap, setTopupBonusCap] = useState(String(initial.firstTopupBonusCapNaira));
  const valid =
    wholeNaira(referrer, 100_000) &&
    wholeNaira(referee, 100_000) &&
    wholeNaira(minTopup, 10_000_000) &&
    percentOk(commission, 50) &&
    wholeNaira(days, 3650) &&
    wholeNaira(cap, 10_000_000) &&
    percentOk(topupBonus, 100) &&
    wholeNaira(topupBonusCap, 10_000_000);
  const save = useMutation({
    mutationFn: () =>
      api(
        "/api/admin/settings/referrals",
        {
          enabled,
          trigger,
          referrerBonusNaira: Number(referrer),
          refereeBonusNaira: Number(referee),
          minTopupNaira: Number(minTopup),
          commissionPercent: Number(commission),
          commissionBasis: basis,
          commissionDays: Number(days),
          commissionCapNaira: Number(cap),
          firstTopupBonusPercent: Number(topupBonus),
          firstTopupBonusCapNaira: Number(topupBonusCap),
        },
        "PATCH",
      ),
    onSuccess: () => {
      toast.success("Referral settings saved");
      onSaved();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const digits = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => set(e.target.value.replace(/\D/g, ""));
  const decimal = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => set(e.target.value.replace(/[^\d.]/g, ""));
  const sub = "mt-2 border-t border-border pt-5";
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

        <div className={sub}>
          <p className="font-bold">Percentage commission</p>
          <p className="mt-1 text-xs text-muted">
            On top of the fixed reward, the referrer earns a share of what each invited person brings in. Good for influencers: give someone a higher
            rate on their page in Admin → Users. 0 turns it off.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ref-pct" className="mb-2 block text-sm font-medium">Commission (%)</label>
              <input id="ref-pct" inputMode="decimal" value={commission} onChange={decimal(setCommission)} className={`${inputCls} max-w-40`} />
              <p className="mt-1 px-1 text-xs text-muted">Default for everyone, up to 50%.</p>
            </div>
            <div>
              <p className="mb-2 text-sm font-medium">Paid on</p>
              <Select
                aria-label="Commission is paid on"
                value={basis}
                onChange={(v) => setBasis(v as ReferralSettings["commissionBasis"])}
                options={[
                  { value: "topup", label: "Every top-up they make" },
                  { value: "purchase", label: "Every order they complete" },
                ]}
              />
              <p className="mt-1 px-1 text-xs text-muted">
                {basis === "purchase" ? "Paid when an order finishes, on the amount kept after any refund." : "Paid the moment a top-up succeeds."}
              </p>
            </div>
            <div>
              <label htmlFor="ref-days" className="mb-2 block text-sm font-medium">For how long (days)</label>
              <input id="ref-days" inputMode="numeric" value={days} onChange={digits(setDays)} className={`${inputCls} max-w-40`} />
              <p className="mt-1 px-1 text-xs text-muted">Counted from when the invited person signed up. 0 = forever.</p>
            </div>
            <div>
              <label htmlFor="ref-cap" className="mb-2 block text-sm font-medium">Most per invited person (₦)</label>
              <input id="ref-cap" inputMode="numeric" value={cap} onChange={digits(setCap)} className={`${inputCls} max-w-40`} />
              <p className="mt-1 px-1 text-xs text-muted">Total commission from one person. 0 = no limit.</p>
            </div>
          </div>
        </div>

        <div className={sub}>
          <p className="font-bold">First top-up bonus for the invited person</p>
          <p className="mt-1 text-xs text-muted">
            Extra wallet credit on their first top-up after signing up with a code, e.g. &quot;use my code and get 10% extra&quot;. 0 turns it off.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ref-tb" className="mb-2 block text-sm font-medium">Bonus (%)</label>
              <input id="ref-tb" inputMode="decimal" value={topupBonus} onChange={decimal(setTopupBonus)} className={`${inputCls} max-w-40`} />
            </div>
            <div>
              <label htmlFor="ref-tbcap" className="mb-2 block text-sm font-medium">Most it can be (₦)</label>
              <input id="ref-tbcap" inputMode="numeric" value={topupBonusCap} onChange={digits(setTopupBonusCap)} className={`${inputCls} max-w-40`} />
              <p className="mt-1 px-1 text-xs text-muted">0 = no limit.</p>
            </div>
          </div>
        </div>

        {!valid && (
          <p className="px-1 text-xs text-red-500">
            Bonuses are whole naira up to ₦100,000, limits up to ₦10,000,000 and 3,650 days, commission up to 50% and the top-up bonus up to 100%
            (at most 2 decimals).
          </p>
        )}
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

type LinksSettings = { channels: Channel[]; bots: { telegram: string; whatsapp: string }; saved: boolean };

/** Support channels and bot links, shown on the website (header, footer, contact section) and in both bots. */
function SupportChannelsCard() {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ["admin-links"], queryFn: () => api<LinksSettings>("/api/admin/settings/links") });
  return data ? <SupportChannelsForm key={JSON.stringify(data)} initial={data} onSaved={() => queryClient.invalidateQueries({ queryKey: ["admin-links"] })} /> : null;
}

const newId = () => `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function SupportChannelsForm({ initial, onSaved }: { initial: LinksSettings; onSaved: () => void }) {
  const [channels, setChannels] = useState(initial.channels);
  const [bots, setBots] = useState(initial.bots);

  const update = (i: number, patch: Partial<Channel>) => setChannels((list) => list.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  const move = (i: number, by: number) =>
    setChannels((list) => {
      const next = [...list];
      [next[i], next[i + by]] = [next[i + by], next[i]];
      return next;
    });
  const setType = (i: number, type: ChannelType) => {
    const c = channels[i];
    // Keep a custom label; replace one that was just the old type's name.
    update(i, { type, label: !c.label || c.label === CHANNEL_INFO[c.type].name ? CHANNEL_INFO[type].name : c.label });
  };
  const add = () =>
    setChannels((list) => [...list, { id: newId(), type: "whatsapp", label: CHANNEL_INFO.whatsapp.name, value: "", note: "", enabled: true }]);

  const problems = channels.filter((c) => !c.label.trim() || (c.enabled && !channelHref(c.type, c.value))).length;
  const botProblem = (["telegram", "whatsapp"] as const).some((k) => bots[k].trim() && !botHref(bots[k]));
  const changed = JSON.stringify({ channels, bots }) !== JSON.stringify({ channels: initial.channels, bots: initial.bots });

  const save = useMutation({
    mutationFn: () => api("/api/admin/settings/links", { channels, bots }, "PATCH"),
    onSuccess: () => {
      toast.success("Support channels saved. The website and bots show them within a few minutes.");
      onSaved();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Card>
      <p className="text-lg font-bold">Support channels</p>
      <p className="mt-1 text-sm text-muted">
        Shown in the website&apos;s header, footer and contact section, and on the Help and Support screens of both bots, in this order. The first
        WhatsApp channel also gets the floating &quot;Chat with us&quot; button.
        {!initial.saved && " You haven't saved yet, so these come from the old environment settings."}
      </p>

      <div className="mt-5 space-y-3">
        {channels.length === 0 && <p className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted">No channels yet. Add one below.</p>}
        {channels.map((c, i) => {
          const href = channelHref(c.type, c.value);
          return (
            <div key={c.id} className={`rounded-2xl border border-border p-4 ${c.enabled ? "" : "opacity-60"}`}>
              <div className="flex flex-wrap items-center gap-2">
                <ChannelIcon type={c.type} />
                <Select
                  aria-label="Channel type"
                  size="sm"
                  className="w-44"
                  value={c.type}
                  onChange={(v) => setType(i, v as ChannelType)}
                  options={CHANNEL_TYPES.map((t) => ({ value: t, label: CHANNEL_INFO[t].name }))}
                />
                <div className="ml-auto flex items-center gap-1">
                  <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="rounded-full p-1.5 hover:bg-surface disabled:opacity-30">
                    <HugeiconsIcon icon={ArrowUp01Icon} size={16} />
                  </button>
                  <button type="button" aria-label="Move down" disabled={i === channels.length - 1} onClick={() => move(i, 1)} className="rounded-full p-1.5 hover:bg-surface disabled:opacity-30">
                    <HugeiconsIcon icon={ArrowDown01Icon} size={16} />
                  </button>
                  <button type="button" aria-label="Remove" onClick={() => setChannels((list) => list.filter((_, j) => j !== i))} className="rounded-full p-1.5 text-red-500 hover:bg-red-500/10">
                    <HugeiconsIcon icon={Delete02Icon} size={16} />
                  </button>
                </div>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor={`ch-label-${c.id}`} className="mb-1.5 block text-xs font-medium">Label</label>
                  <input id={`ch-label-${c.id}`} value={c.label} maxLength={40} onChange={(e) => update(i, { label: e.target.value })} placeholder="Chat on WhatsApp" className={inputCls} />
                </div>
                <div>
                  <label htmlFor={`ch-value-${c.id}`} className="mb-1.5 block text-xs font-medium">
                    {c.type === "email" ? "Email address" : c.type === "phone" ? "Phone number" : "Link, handle or number"}
                  </label>
                  <input id={`ch-value-${c.id}`} value={c.value} maxLength={200} onChange={(e) => update(i, { value: e.target.value })} placeholder={CHANNEL_INFO[c.type].placeholder} className={inputCls} />
                </div>
              </div>
              <p className={`mt-1 truncate px-1 text-xs ${href ? "text-muted" : "text-red-500"}`}>
                {href ? `Opens ${href}` : c.value.trim() ? `Not a valid ${CHANNEL_INFO[c.type].name} ${c.type === "email" ? "address" : "link"}` : "Required"}
              </p>
              {!c.label.trim() && <p className="px-1 text-xs text-red-500">Add a label.</p>}
              <div className="mt-3">
                <label htmlFor={`ch-note-${c.id}`} className="mb-1.5 block text-xs font-medium">Short note (optional)</label>
                <input id={`ch-note-${c.id}`} value={c.note} maxLength={80} onChange={(e) => update(i, { note: e.target.value })} placeholder="Fastest for quick questions" className={inputCls} />
              </div>
              <div className="mt-3">
                <Toggle on={c.enabled} onChange={(v) => update(i, { enabled: v })} label={c.enabled ? "Shown" : "Hidden"} />
              </div>
            </div>
          );
        })}
        <button type="button" disabled={channels.length >= MAX_CHANNELS} onClick={add} className={`${smallBtn} inline-flex items-center gap-1.5`}>
          <HugeiconsIcon icon={Add01Icon} size={14} />
          Add channel
        </button>
      </div>

      <div className="mt-6 border-t border-border pt-5">
        <p className="font-bold">Bot links</p>
        <p className="mt-1 text-sm text-muted">
          Used for the bot buttons on the website and the referral links. Leave one empty to hide that bot everywhere.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {(
            [
              ["telegram", "Telegram bot", "https://t.me/YourBot"],
              ["whatsapp", "WhatsApp bot", "https://wa.me/234…"],
            ] as const
          ).map(([k, label, ph]) => (
            <div key={k}>
              <label htmlFor={`bot-${k}`} className="mb-1.5 block text-xs font-medium">{label}</label>
              <input id={`bot-${k}`} value={bots[k]} maxLength={200} onChange={(e) => setBots((b) => ({ ...b, [k]: e.target.value }))} placeholder={ph} className={inputCls} />
              {bots[k].trim() && !botHref(bots[k]) && <p className="mt-1 px-1 text-xs text-red-500">Must start with https://</p>}
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={!changed || problems > 0 || botProblem || save.isPending}
          onClick={() => save.mutate()}
          className="rounded-full bg-ink px-6 py-3 text-sm font-semibold text-ink-foreground disabled:opacity-50"
        >
          {save.isPending ? "Saving…" : "Save support channels"}
        </button>
        {problems > 0 && <p className="text-xs text-red-500">Fix or hide the {problems === 1 ? "channel" : `${problems} channels`} marked in red.</p>}
      </div>
    </Card>
  );
}

const TABS = [
  { id: "general", label: "General" },
  { id: "pricing", label: "Exchange rates" },
  { id: "rewards", label: "Bonuses & referrals" },
  { id: "support", label: "Support channels" },
  { id: "api", label: "Developer API" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export default function AdminSettings() {
  // The open tab is kept in the URL hash (#support…) so a reload or a shared link opens the same one.
  const [tab, setTab] = useState<TabId>("general");
  useEffect(() => {
    const fromHash = TABS.find((t) => `#${t.id}` === window.location.hash)?.id;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (fromHash) setTab(fromHash);
  }, []);
  const open = (id: TabId) => {
    setTab(id);
    history.replaceState(null, "", `#${id}`);
  };

  return (
    <div className="max-w-2xl">
      <PageHeader
        title="Settings"
        subtitle="Admin security and platform settings. Signed-in admins must also enter a 5-digit code we email to them to open the dashboard."
      />

      <div className="no-scrollbar mb-5 flex gap-1 overflow-x-auto rounded-full border border-border bg-surface p-1" role="tablist" aria-label="Settings sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => open(t.id)}
            className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition ${
              tab === t.id ? "bg-background shadow-sm" : "text-muted hover:text-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="[&>*:first-child]:mt-0">
        {tab === "general" && <GeneralTab />}
        {tab === "pricing" && <ExchangeRatesCard />}
        {tab === "rewards" && (
          <>
            <SignupBonusCard />
            <ReferralsCard />
          </>
        )}
        {tab === "support" && <SupportChannelsCard />}
        {tab === "api" && <ApiSettingsCard />}
      </div>
    </div>
  );
}

function GeneralTab() {
  const queryClient = useQueryClient();
  const lock = useMutation({
    mutationFn: () => api("/api/admin/unlock", undefined, "DELETE"),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminStatusKey }),
  });
  return (
    <Card>
      <p className="text-lg font-bold">Lock the dashboard</p>
      <p className="mt-1 text-sm text-muted">
        Unlocked sessions last 8 hours. Lock now if you&apos;re stepping away from a shared device. Next time you open the dashboard we&apos;ll email you a new code.
      </p>
      <button type="button" disabled={lock.isPending} onClick={() => lock.mutate()} className={`${smallBtn} mt-4`}>
        Lock now
      </button>
    </Card>
  );
}
