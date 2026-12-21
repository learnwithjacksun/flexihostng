"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import OtpInput from "@/components/ui/otp-input";
import { useAuthStore } from "@/lib/auth-store";
import { formatNaira } from "@/lib/money";
import { clearRefCode, cleanRefCode, readRefCode } from "@/lib/referral-code";
import { emailSchema, phoneSchema, type EmailInput, type PhoneInput } from "@/lib/validation";

const RESEND_SECONDS = 30;

async function post(url: string, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong");
  return data;
}

export default function AuthModal() {
  const { open, step, email, closeModal } = useAuthStore();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeModal();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, closeModal]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && closeModal()}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Sign in"
            className="relative w-full max-w-md rounded-3xl border border-border bg-background p-7 shadow-2xl"
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: 0.2 }}
          >
            <button
              type="button"
              onClick={closeModal}
              aria-label="Close"
              className="absolute right-4 top-4 flex size-8 items-center justify-center rounded-full text-muted hover:bg-surface"
            >
              <HugeiconsIcon icon={Cancel01Icon} size={18} />
            </button>
            {step === "email" && <EmailStep />}
            {step === "otp" && <OtpStep email={email} />}
            {step === "phone" && <PhoneStep />}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function EmailStep() {
  const goToOtp = useAuthStore((s) => s.goToOtp);
  const storedEmail = useAuthStore((s) => s.email);
  const storedRef = useAuthStore((s) => s.ref);
  // Filled in from a referral link the visitor opened earlier, if any.
  const [ref, setRef] = useState(() => storedRef || (typeof window === "undefined" ? "" : readRefCode()));
  const [showRef, setShowRef] = useState(!!ref);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<EmailInput>({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: storedEmail },
  });

  const send = useMutation({
    mutationFn: (v: { email: string }) => post("/api/auth/request-otp", v),
    onSuccess: (_d, v) => goToOtp(v.email, cleanRefCode(ref)),
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <form onSubmit={handleSubmit((v) => send.mutate({ email: v.email.trim().toLowerCase() }))}>
      <h2 className="text-2xl font-bold tracking-tight">Sign in to Flexihost</h2>
      <p className="mt-2 text-sm text-muted">
        Enter your email and we&apos;ll send you a 5-digit code. No account yet? We&apos;ll create
        one for you automatically.
      </p>
      <input
        type="email"
        autoComplete="email"
        autoFocus
        placeholder="you@example.com"
        aria-invalid={!!errors.email}
        {...register("email")}
        className="mt-6 w-full rounded-full border border-border bg-surface px-5 py-3 text-[15px] outline-none focus:border-brand"
      />
      {errors.email && <p className="mt-2 px-2 text-xs text-red-500">{errors.email.message}</p>}
      {showRef ? (
        <div className="mt-3">
          <input
            aria-label="Referral code (optional)"
            placeholder="Referral code (optional)"
            autoComplete="off"
            maxLength={12}
            value={ref}
            onChange={(e) => setRef(cleanRefCode(e.target.value))}
            className="w-full rounded-full border border-border bg-surface px-5 py-3 text-[15px] uppercase tracking-wider outline-none placeholder:normal-case placeholder:tracking-normal focus:border-brand"
          />
          <p className="mt-1.5 px-2 text-xs text-muted">Only counts when you&apos;re creating a new account.</p>
        </div>
      ) : (
        <button type="button" onClick={() => setShowRef(true)} className="mt-3 px-2 text-xs font-medium text-muted underline hover:text-foreground">
          Have a referral code?
        </button>
      )}
      <button
        type="submit"
        disabled={send.isPending}
        className="mt-5 w-full rounded-full bg-ink py-3 text-sm font-semibold text-ink-foreground disabled:opacity-60"
      >
        {send.isPending ? "Sending code…" : "Continue"}
      </button>
    </form>
  );
}

function PhoneStep() {
  const finish = useAuthStore((s) => s.finish);
  const queryClient = useQueryClient();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<PhoneInput>({ resolver: zodResolver(phoneSchema) });

  const save = useMutation({
    mutationFn: (v: { phone: string }) => post("/api/user/phone", v),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["me"] });
      toast.success("Phone number saved");
      finish();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <form onSubmit={handleSubmit((v) => save.mutate({ phone: v.phone }))}>
      <h2 className="text-2xl font-bold tracking-tight">One last step</h2>
      <p className="mt-2 text-sm text-muted">
        Add your phone number so we can set up your payment account and send order updates. It
        stays private and is never shared or used for marketing.
      </p>
      <div className="mt-6 flex items-center rounded-full border border-border bg-surface focus-within:border-brand">
        <span className="select-none border-r border-border py-3 pl-5 pr-3 text-[15px] text-muted">
          +234
        </span>
        <input
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          autoFocus
          placeholder="801 234 5678"
          aria-invalid={!!errors.phone}
          {...register("phone")}
          className="min-w-0 flex-1 bg-transparent px-3 py-3 text-[15px] outline-none"
        />
      </div>
      {errors.phone && <p className="mt-2 px-2 text-xs text-red-500">{errors.phone.message}</p>}
      <button
        type="submit"
        disabled={save.isPending}
        className="mt-5 w-full rounded-full bg-ink py-3 text-sm font-semibold text-ink-foreground disabled:opacity-60"
      >
        {save.isPending ? "Saving…" : "Save and continue"}
      </button>
    </form>
  );
}

function OtpStep({ email }: { email: string }) {
  const { backToEmail, goToPhone, finish, setBonus, ref } = useAuthStore();
  const queryClient = useQueryClient();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const verify = useMutation({
    mutationFn: (code: string) => post("/api/auth/verify-otp", { email, code, ...(ref ? { ref } : {}) }),
    onSuccess: (data: {
      needsPhone?: boolean;
      signupBonusKobo?: number;
      referralWelcomeKobo?: number;
      referralLockedBonus?: { kobo: number; targetKobo: number; basis: string } | null;
      referral?: "applied" | "existing_account" | "invalid" | "disabled" | null;
    }) => {
      queryClient.invalidateQueries({ queryKey: ["me"] });
      clearRefCode(); // used (or not applicable): don't offer it again
      const bonus = (data.signupBonusKobo ?? 0) + (data.referralWelcomeKobo ?? 0);
      if (bonus) setBonus(bonus);
      else toast.success("Signed in");
      if (data.referral === "existing_account") toast.info("Referral codes only apply to new accounts.");
      else if (data.referral === "invalid") toast.info("That referral code wasn't found, but your account is ready.");
      const locked = data.referralLockedBonus;
      if (locked) {
        toast.success(`🔒 ${formatNaira(locked.kobo)} bonus waiting for you`, {
          description: `It unlocks once you ${locked.basis === "spend" ? "spend" : "deposit"} ${formatNaira(locked.targetKobo)}. Track it on your Wallet page.`,
          duration: 10_000,
        });
      }
      if (data.needsPhone) goToPhone();
      else finish();
    },
    onError: (e: Error) => {
      setError(e.message);
      setCode("");
    },
  });

  const resend = useMutation({
    mutationFn: () => post("/api/auth/request-otp", { email }),
    onSuccess: () => {
      setCooldown(RESEND_SECONDS);
      setError("");
      toast.success("New code sent");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div>
      <h2 className="text-2xl font-bold tracking-tight">Enter your code</h2>
      <p className="mt-2 text-sm text-muted">
        We sent a 5-digit code to <span className="font-medium text-foreground">{email}</span>.
      </p>
      <div className="mt-6">
        <OtpInput
          value={code}
          onChange={(v) => {
            setCode(v);
            setError("");
          }}
          onComplete={(c) => !verify.isPending && verify.mutate(c)}
          disabled={verify.isPending}
          invalid={!!error}
          autoFocus
        />
      </div>
      {error && <p className="mt-3 text-center text-xs text-red-500">{error}</p>}
      <p className="mt-6 text-center text-sm text-muted">
        {cooldown > 0 ? (
          `Resend code in ${cooldown}s`
        ) : (
          <button
            type="button"
            onClick={() => resend.mutate()}
            disabled={resend.isPending}
            className="font-medium text-foreground underline"
          >
            Resend code
          </button>
        )}
      </p>
      <button
        type="button"
        onClick={backToEmail}
        className="mt-3 w-full text-center text-sm text-muted hover:text-foreground"
      >
        Use a different email
      </button>
    </div>
  );
}
