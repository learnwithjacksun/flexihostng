"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Card, PageHeader, inputCls, smallBtn } from "@/components/admin/ui";
import { Toggle } from "@/components/ui/filters";
import { adminStatusKey, useAdminStatus } from "@/components/admin/unlock-gate";
import OtpInput from "@/components/ui/otp-input";
import { api } from "@/lib/api-client";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-sm font-medium">{label}</p>
      {children}
    </div>
  );
}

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
  const { data } = useAdminStatus();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");

  const change = useMutation({
    mutationFn: () => api("/api/admin/passcode", { current, next }, "PATCH"),
    onSuccess: () => {
      toast.success("Passcode updated. Other admin sessions were signed out.");
      setCurrent("");
      setNext("");
      setConfirm("");
      queryClient.invalidateQueries({ queryKey: adminStatusKey });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const lock = useMutation({
    mutationFn: () => api("/api/admin/unlock", undefined, "DELETE"),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminStatusKey }),
  });

  const mismatch = confirm.length === 5 && confirm !== next;
  const valid = current.length === 5 && next.length === 5 && next === confirm && next !== current;

  return (
    <div className="max-w-xl">
      <PageHeader
        title="Settings"
        subtitle="Admin security. Even signed-in admins must enter this 5-digit passcode to open the dashboard."
      />

      {data?.usingDefault && (
        <div className="mb-6 rounded-2xl bg-amber-500/10 px-5 py-4 text-sm text-amber-700">
          You&apos;re still using the default passcode (<b>12345</b>). Change it below before going live.
        </div>
      )}

      <Card>
        <p className="text-lg font-bold">Change admin passcode</p>
        <form
          className="mt-5 space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid && !change.isPending) change.mutate();
          }}
        >
          <Field label="Current passcode">
            <OtpInput value={current} onChange={setCurrent} mask label="Current passcode digit" disabled={change.isPending} />
          </Field>
          <Field label="New passcode">
            <OtpInput value={next} onChange={setNext} mask label="New passcode digit" disabled={change.isPending} />
          </Field>
          <Field label="Confirm new passcode">
            <OtpInput value={confirm} onChange={setConfirm} mask invalid={mismatch} label="Confirm passcode digit" disabled={change.isPending} />
          </Field>
          {mismatch && <p className="px-1 text-xs text-red-500">The passcodes don&apos;t match.</p>}
          {next.length === 5 && next === current && <p className="px-1 text-xs text-red-500">The new passcode must be different.</p>}
          <button
            type="submit"
            disabled={!valid || change.isPending}
            className="rounded-full bg-ink px-6 py-3 text-sm font-semibold text-ink-foreground disabled:opacity-50"
          >
            {change.isPending ? "Saving…" : "Update passcode"}
          </button>
        </form>
        <p className="mt-4 text-xs text-muted">
          Stored as a salted hash, never in plain text. Changing it signs out other admin sessions. After 5 wrong
          attempts an admin is locked out for 15 minutes.
        </p>
      </Card>

      <Card className="mt-5">
        <p className="text-lg font-bold">Lock the dashboard</p>
        <p className="mt-1 text-sm text-muted">
          Unlocked sessions last 8 hours. Lock now if you&apos;re stepping away from a shared device.
        </p>
        <button type="button" disabled={lock.isPending} onClick={() => lock.mutate()} className={`${smallBtn} mt-4`}>
          Lock now
        </button>
      </Card>

      <SignupBonusCard />
      <ApiSettingsCard />
    </div>
  );
}
