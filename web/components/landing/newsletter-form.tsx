"use client";

import { useState } from "react";
import { toast } from "sonner";
import { submitJaccForm } from "@/lib/jaccforms";
import { formKeys } from "@/lib/site";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Footer email signup, posted to its own JaccForms form. Hidden when no form key is configured. */
export default function NewsletterForm() {
  const formKey = formKeys.newsletter;
  const [email, setEmail] = useState("");
  const [gotcha, setGotcha] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  if (!formKey) return null;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const value = email.trim().toLowerCase();
    if (!EMAIL.test(value)) {
      setError("Enter a valid email address");
      return;
    }
    setError(null);
    setState("sending");
    const result = await submitJaccForm(formKey!, { email: value, source: "Website footer", _gotcha: gotcha });
    if (result.ok) {
      setState("done");
      setEmail("");
      toast.success("You're subscribed. Watch your inbox for updates.");
    } else {
      setState("idle");
      setError(result.fieldErrors?.email ?? result.message);
    }
  }

  return (
    <div>
      <p className="text-sm font-semibold">Get updates and offers</p>
      <p className="mt-1 text-xs text-muted">New services, price drops and tips. No spam, unsubscribe any time.</p>
      {state === "done" ? (
        <p role="status" className="mt-4 rounded-2xl bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-400">
          Thanks! You&apos;re on the list.
        </p>
      ) : (
        <form
          onSubmit={onSubmit}
          noValidate
          action={`https://jaccforms.questlabs.cc/api/f/${formKey}`}
          method="POST"
          className="mt-4"
        >
          <div className="flex items-center rounded-full border border-border bg-surface p-1 focus-within:border-brand">
            <label htmlFor="newsletter-email" className="sr-only">
              Email address
            </label>
            <input
              id="newsletter-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={!!error}
              className="min-w-0 flex-1 bg-transparent px-4 py-2 text-sm outline-none placeholder:text-muted"
            />
            <button
              type="submit"
              disabled={state === "sending"}
              className="shrink-0 rounded-full bg-brand px-4 py-2 text-sm font-semibold text-brand-foreground transition hover:brightness-110 disabled:opacity-60"
            >
              {state === "sending" ? "…" : "Subscribe"}
            </button>
          </div>
          <input
            type="text"
            name="_gotcha"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden
            className="hidden"
            value={gotcha}
            onChange={(e) => setGotcha(e.target.value)}
          />
          {error && <p className="mt-2 px-2 text-xs text-red-500">{error}</p>}
        </form>
      )}
    </div>
  );
}
