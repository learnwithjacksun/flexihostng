"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Card } from "@/components/admin/ui";
import { Toggle } from "@/components/ui/filters";
import Select from "@/components/ui/select";
import { api } from "@/lib/api-client";
import {
  describeRules,
  naira,
  percentOf,
  type CommissionBasis,
  type ReferralSettings,
  type ReferralTrigger,
  type UnlockBasis,
} from "@/lib/referral-rules";

/**
 * Admin → Settings → Bonuses & referrals. One form in three parts (what the referrer earns, what the new user
 * gets, influencer codes), a live preview of what users read, and a save bar that appears once something changes.
 */

// ---- Fields: kept as typed (strings) and checked as you go ----

type NumKey =
  | "referrerBonusNaira"
  | "minTopupNaira"
  | "commissionPercent"
  | "commissionDays"
  | "commissionCapNaira"
  | "refereeBonusNaira"
  | "firstTopupBonusPercent"
  | "firstTopupBonusCapNaira"
  | "influencerBonusNaira"
  | "influencerUnlockNaira";

type Form = Record<NumKey, string> & {
  enabled: boolean;
  trigger: ReferralTrigger;
  commissionBasis: CommissionBasis;
  unlockBasis: UnlockBasis;
};

/** Limits match app/api/admin/settings/referrals/route.ts. `decimals`: percentages may have 2. */
const RULES: Record<NumKey, { max: number; decimals?: boolean; label: string }> = {
  referrerBonusNaira: { max: 100_000, label: "₦100,000" },
  minTopupNaira: { max: 10_000_000, label: "₦10,000,000" },
  commissionPercent: { max: 50, decimals: true, label: "50%" },
  commissionDays: { max: 3650, label: "3,650 days" },
  commissionCapNaira: { max: 10_000_000, label: "₦10,000,000" },
  refereeBonusNaira: { max: 100_000, label: "₦100,000" },
  firstTopupBonusPercent: { max: 100, decimals: true, label: "100%" },
  firstTopupBonusCapNaira: { max: 10_000_000, label: "₦10,000,000" },
  influencerBonusNaira: { max: 1_000_000, label: "₦1,000,000" },
  influencerUnlockNaira: { max: 100_000_000, label: "₦100,000,000" },
};
const NUM_KEYS = Object.keys(RULES) as NumKey[];

function fieldError(key: NumKey, v: string): string | null {
  const r = RULES[key];
  if (v === "") return "Required (use 0 to turn it off)";
  if (!(r.decimals ? /^\d+(\.\d{1,2})?$/ : /^\d+$/).test(v)) return r.decimals ? "A number, up to 2 decimals" : "A whole number";
  if (Number(v) > r.max) return `At most ${r.label}`;
  return null;
}

const toForm = (s: ReferralSettings): Form => ({
  enabled: s.enabled,
  trigger: s.trigger,
  commissionBasis: s.commissionBasis,
  unlockBasis: s.unlockBasis,
  ...(Object.fromEntries(NUM_KEYS.map((k) => [k, String(s[k])])) as Record<NumKey, string>),
});

/** Invalid fields count as 0, so the preview still reads sensibly while you type. */
const toSettings = (f: Form): ReferralSettings => ({
  enabled: f.enabled,
  trigger: f.trigger,
  commissionBasis: f.commissionBasis,
  unlockBasis: f.unlockBasis,
  ...(Object.fromEntries(NUM_KEYS.map((k) => [k, fieldError(k, f[k]) ? 0 : Number(f[k])])) as Record<NumKey, number>),
});

// ---- Small building blocks ----

function Section({ step, title, subtitle, children }: { step: number; title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand/15 text-sm font-bold text-brand">{step}</span>
        <div className="min-w-0">
          <h3 className="font-bold">{title}</h3>
          <p className="mt-0.5 text-xs text-muted">{subtitle}</p>
        </div>
      </div>
      <div className="mt-4 space-y-5">{children}</div>
    </section>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">{title}</p>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </div>
  );
}

/** A number input with its unit inside (₦ before, % or days after). */
function NumberField({
  id,
  label,
  unit,
  value,
  onChange,
  hint,
  error,
  decimals,
}: {
  id: string;
  label: string;
  unit: "₦" | "%" | "days";
  value: string;
  onChange: (v: string) => void;
  hint?: React.ReactNode;
  error?: string | null;
  decimals?: boolean;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <div
        className={`flex max-w-56 items-center rounded-full border bg-surface text-sm transition focus-within:border-brand ${
          error ? "border-red-500" : "border-border"
        }`}
      >
        {unit === "₦" && <span className="select-none pl-4 text-muted">₦</span>}
        <input
          id={id}
          inputMode={decimals ? "decimal" : "numeric"}
          value={value}
          aria-invalid={!!error}
          onChange={(e) => onChange(e.target.value.replace(decimals ? /[^\d.]/g : /\D/g, ""))}
          className={`min-w-0 flex-1 bg-transparent py-2 outline-none ${unit === "₦" ? "pl-1.5 pr-4" : "pl-4"}`}
        />
        {unit !== "₦" && <span className="select-none pr-4 text-muted">{unit}</span>}
      </div>
      {error ? <p className="mt-1 px-1 text-xs text-red-500">{error}</p> : hint && <p className="mt-1 px-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

/** Pill buttons for a short list of choices, each with a one-line explanation under the row. */
function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; hint: string }[];
}) {
  const current = options.find((o) => o.value === value);
  return (
    <div className="sm:col-span-2">
      <p className="mb-1.5 text-sm font-medium">{label}</p>
      <div className="inline-flex flex-wrap gap-1 rounded-2xl border border-border bg-surface p-1" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={o.value === value}
            onClick={() => onChange(o.value)}
            className={`rounded-xl px-3.5 py-1.5 text-sm font-semibold transition ${
              o.value === value ? "bg-background shadow-sm" : "text-muted hover:text-foreground"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
      {current && <p className="mt-1 px-1 text-xs text-muted">{current.hint}</p>}
    </div>
  );
}

/** What users will read on their Refer & earn page and in the bots, as the form stands. */
function Preview({ settings }: { settings: ReferralSettings }) {
  const normal = describeRules(settings);
  const influencer = describeRules(settings, { partner: true });
  const box = (title: string, r: { referrer: string; referee: string | null }) => (
    <div className="rounded-2xl bg-background p-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted">{title}</p>
      <p className="mt-2 text-sm">{r.referrer}</p>
      {r.referee && <p className="mt-1.5 text-sm text-muted">{r.referee}</p>}
    </div>
  );
  return (
    <div className="rounded-2xl border border-brand/25 bg-brand/5 p-4">
      <p className="text-sm font-bold">Preview</p>
      <p className="mt-0.5 text-xs text-muted">Exactly what users read on their Refer &amp; earn page and in the bots. Updates as you type.</p>
      {settings.enabled ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {box("A normal user's page", normal)}
          {box("An influencer's page", influencer)}
        </div>
      ) : (
        <p className="mt-3 rounded-2xl bg-background p-4 text-sm text-muted">Referrals are off: codes are ignored and nothing is paid.</p>
      )}
    </div>
  );
}

// ---- The card ----

export default function ReferralSettingsCard() {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ["admin-referrals"], queryFn: () => api<ReferralSettings>("/api/admin/settings/referrals") });
  if (!data) return <Card className="mt-5 text-sm text-muted">Loading referral settings…</Card>;
  return <ReferralForm key={JSON.stringify(data)} initial={data} onSaved={() => queryClient.invalidateQueries({ queryKey: ["admin-referrals"] })} />;
}

function ReferralForm({ initial, onSaved }: { initial: ReferralSettings; onSaved: () => void }) {
  const start = useMemo(() => toForm(initial), [initial]);
  const [f, setF] = useState<Form>(start);
  const set = <K extends keyof Form>(k: K) => (v: Form[K]) => setF((x) => ({ ...x, [k]: v }));

  const errors = Object.fromEntries(NUM_KEYS.map((k) => [k, fieldError(k, f[k])])) as Record<NumKey, string | null>;
  const errorCount = Object.values(errors).filter(Boolean).length;
  const dirty = JSON.stringify(f) !== JSON.stringify(start);
  const settings = toSettings(f);

  const save = useMutation({
    mutationFn: () => api("/api/admin/settings/referrals", toSettings(f), "PATCH"),
    onSuccess: () => {
      toast.success("Referral settings saved. They apply from now on.");
      onSaved();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const num = (k: NumKey, label: string, unit: "₦" | "%" | "days", hint?: React.ReactNode) => (
    <NumberField id={`ref-${k}`} label={label} unit={unit} value={f[k]} onChange={set(k)} hint={hint} error={errors[k]} decimals={RULES[k].decimals} />
  );

  // A worked example makes a percentage concrete.
  const example = percentOf(1_000_000, settings.commissionPercent, Math.round(settings.commissionCapNaira * 100)) / 100;
  const ongoing = f.commissionBasis !== "first_topup";

  return (
    <Card className="mt-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-lg font-bold">Referrals</p>
          <p className="mt-1 max-w-lg text-sm text-muted">
            Every user has a referral code and links on their Refer &amp; earn page. Only brand-new accounts can be referred, and every reward is paid
            at most once. Changes apply from now on.
          </p>
        </div>
        <Toggle on={f.enabled} onChange={set("enabled")} label={f.enabled ? "On" : "Off"} />
      </div>

      <div className={`mt-5 space-y-4 ${f.enabled ? "" : "opacity-60"}`}>
        <Preview settings={settings} />

        <Section step={1} title="The referrer earns" subtitle="What someone gets for inviting people. Use either or both. 0 turns a reward off.">
          <Group title="Percentage">
            {num(
              "commissionPercent",
              "Commission",
              "%",
              settings.commissionPercent > 0
                ? `e.g. a ₦10,000 ${f.commissionBasis === "purchase" ? "order" : "deposit"} pays the referrer ${naira(example)}.`
                : "0 = off. Influencers can have their own rate.",
            )}
            <Segmented<CommissionBasis>
              label="Paid on"
              value={f.commissionBasis}
              onChange={set("commissionBasis")}
              options={[
                { value: "first_topup", label: "First deposit", hint: "Once per invited person, on their first successful top-up." },
                { value: "topup", label: "Every deposit", hint: "On each successful top-up, for the time limit below." },
                { value: "purchase", label: "Every order", hint: "When an order finishes, on the amount kept after any refund." },
              ]}
            />
            {ongoing && num("commissionDays", "For how long", "days", "Counted from when they signed up. 0 = forever.")}
            {num("commissionCapNaira", "Most per invited person", "₦", "Total commission from one person. 0 = no limit.")}
          </Group>

          <Group title="Fixed reward">
            {num("referrerBonusNaira", "Amount", "₦", "A one-off amount per invited person. 0 = off.")}
            {Number(f.referrerBonusNaira) > 0 && (
              <div>
                <p className="mb-1.5 text-sm font-medium">Paid when they…</p>
                <Select
                  aria-label="When the fixed reward is paid"
                  value={f.trigger}
                  onChange={(v) => set("trigger")(v as ReferralTrigger)}
                  options={[
                    { value: "topup", label: "Top up (with a minimum)" },
                    { value: "first_purchase", label: "Make their first purchase" },
                    { value: "signup", label: "Sign up (easiest to abuse)" },
                  ]}
                />
              </div>
            )}
            {Number(f.referrerBonusNaira) > 0 && f.trigger === "topup" && num("minTopupNaira", "Minimum top-up", "₦", "Their first top-up of at least this pays. 0 = any.")}
          </Group>
        </Section>

        <Section step={2} title="The new user gets" subtitle="A reason to use a code when signing up. On top of the normal sign-up bonus.">
          <Group title="Normal codes">
            {num("refereeBonusNaira", "Welcome bonus", "₦", "Credited the moment they sign up. 0 = none.")}
          </Group>
          <Group title="All codes">
            {num("firstTopupBonusPercent", "Extra on first top-up", "%", "e.g. 10% means a ₦5,000 top-up gets ₦500 extra. 0 = none.")}
            {Number(f.firstTopupBonusPercent) > 0 && num("firstTopupBonusCapNaira", "Most that extra can be", "₦", "0 = no limit.")}
          </Group>
        </Section>

        <Section
          step={3}
          title="Influencer codes"
          subtitle="People who sign up with an influencer's code get this bonus instead of the welcome bonus. They can see it, but can only use it once they've transacted enough."
        >
          <Group title="Default for every influencer">
            {num("influencerBonusNaira", "Bonus", "₦", "0 = none.")}
            {num("influencerUnlockNaira", "Unlocks after", "₦", "0 = usable straight away.")}
            <Segmented<UnlockBasis>
              label="What counts towards unlocking"
              value={f.unlockBasis}
              onChange={set("unlockBasis")}
              options={[
                { value: "spend", label: "Money spent", hint: "Completed orders. Refunded ones don't count, so it can't be gamed with a top-up and a cancel." },
                { value: "topup", label: "Money deposited", hint: "Successful wallet top-ups." },
              ]}
            />
          </Group>
          <p className="text-xs text-muted">
            Make someone an influencer, or give them their own amounts, on their page in{" "}
            <Link href="/admin/users?partner=true" className="font-semibold text-brand hover:underline">
              Users → Influencers
            </Link>
            . A new user&apos;s amount and target are fixed when they sign up.
          </p>
        </Section>
      </div>

      {/* Appears only with unsaved changes. */}
      {dirty && (
        <div className="sticky bottom-4 z-10 mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-background/95 p-3 pl-4 shadow-lg backdrop-blur">
          <p className={`text-sm ${errorCount ? "text-red-500" : "text-muted"}`}>
            {errorCount ? `Fix ${errorCount === 1 ? "the field" : `${errorCount} fields`} marked in red to save.` : "You have unsaved changes."}
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setF(start)} disabled={save.isPending} className="rounded-full px-4 py-2 text-sm font-semibold text-muted hover:bg-surface">
              Discard
            </button>
            <button
              type="button"
              disabled={errorCount > 0 || save.isPending}
              onClick={() => save.mutate()}
              className="rounded-full bg-ink px-5 py-2 text-sm font-semibold text-ink-foreground disabled:opacity-50"
            >
              {save.isPending ? "Saving…" : "Save changes"}
            </button>
          </div>
        </div>
      )}
    </Card>
  );
}
