"use client";

import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { AnimatePresence, motion } from "framer-motion";
import { HugeiconsIcon } from "@hugeicons/react";
import { CheckmarkCircle02Icon, SentIcon } from "@hugeicons/core-free-icons";
import Select from "@/components/ui/select";
import ExtLink from "@/components/ui/ext-link";
import { submitJaccForm } from "@/lib/jaccforms";
import { CHANNEL_INFO, type PublicChannel } from "@/lib/channels";
import { formKeys } from "@/lib/site";
import { useMe } from "@/lib/use-me";

const topics = [
  { value: "General question", label: "General question" },
  { value: "Order or number issue", label: "Order or number issue" },
  { value: "Wallet & payments", label: "Wallet & payments" },
  { value: "Reseller or partnership", label: "Reseller or partnership" },
];
const NEEDS_REFERENCE = new Set(["Order or number issue", "Wallet & payments"]);

const schema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(80, "That name is too long"),
  email: z.string().trim().max(120, "That email is too long").pipe(z.email("Enter a valid email address")),
  topic: z.string().min(1, "Choose a topic"),
  orderReference: z.string().trim().max(40, "That reference is too long").optional(),
  message: z.string().trim().min(10, "Tell us a little more (at least 10 characters)").max(3000, "Please keep it under 3,000 characters"),
  _gotcha: z.string().optional(),
});
type ContactInput = z.infer<typeof schema>;
type Field = keyof ContactInput;

const input =
  "w-full rounded-2xl border border-border bg-surface px-4 py-3 text-[15px] outline-none transition placeholder:text-muted focus:border-brand aria-[invalid=true]:border-red-500";

function FieldError({ message }: { message?: string }) {
  return message ? <p className="mt-1.5 px-1 text-xs text-red-500">{message}</p> : null;
}

export default function ContactForm({ channels }: { channels: PublicChannel[] }) {
  const formKey = formKeys.contact;
  const { data: me } = useMe();
  const [sent, setSent] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    control,
    reset,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<ContactInput>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", email: "", topic: "General question", orderReference: "", message: "", _gotcha: "" },
  });
  const topic = useWatch({ control, name: "topic" });

  // Signed-in customers: prefill the email so replies reach the right account.
  useEffect(() => {
    if (me?.email && !getValues("email")) setValue("email", me.email);
  }, [me?.email, getValues, setValue]);

  async function onSubmit(values: ContactInput) {
    if (!formKey) return;
    setFailure(null);
    const result = await submitJaccForm(formKey, {
      name: values.name,
      email: values.email,
      topic: values.topic,
      orderReference: NEEDS_REFERENCE.has(values.topic) ? values.orderReference : undefined,
      message: values.message,
      _gotcha: values._gotcha,
    });
    if (result.ok) {
      setSent(values.email);
      toast.success("Message sent. We'll get back to you soon.");
      reset({ name: values.name, email: values.email, topic: "General question", orderReference: "", message: "", _gotcha: "" });
      return;
    }
    if (result.fieldErrors) {
      for (const [field, message] of Object.entries(result.fieldErrors)) {
        if (field in schema.shape) setError(field as Field, { message });
      }
    }
    setFailure(result.message);
  }

  if (!formKey) {
    return (
      <div className="rounded-[28px] border border-dashed border-border bg-background p-8 text-center">
        <p className="font-semibold">The contact form isn&apos;t set up yet.</p>
        {channels.length > 0 && (
          <p className="mt-2 text-sm text-muted">
            Please reach us on{" "}
            {channels.map((c, i) => (
              <span key={c.id}>
                {i > 0 && (i === channels.length - 1 ? " or " : ", ")}
                <ExtLink href={c.href} className="font-semibold text-brand">
                  {CHANNEL_INFO[c.type].name}
                </ExtLink>
              </span>
            ))}{" "}
            in the meantime.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="relative rounded-[28px] border border-border bg-background p-6 shadow-[0_30px_60px_-30px_rgb(110_0_179/0.3)] sm:p-8">
      <AnimatePresence mode="wait">
        {sent ? (
          <motion.div
            key="sent"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="flex min-h-[420px] flex-col items-center justify-center text-center"
            role="status"
          >
            <span className="flex size-16 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600">
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={34} />
            </span>
            <h3 className="mt-5 text-xl font-bold">Thanks, your message is on its way</h3>
            <p className="mt-2 max-w-sm text-sm text-muted">
              We&apos;ll reply to <span className="font-semibold text-foreground">{sent}</span> as soon as we can. For anything
              urgent, message us on WhatsApp.
            </p>
            <button
              type="button"
              onClick={() => setSent(null)}
              className="mt-6 rounded-full border border-border px-5 py-2.5 text-sm font-semibold hover:bg-surface"
            >
              Send another message
            </button>
          </motion.div>
        ) : (
          <motion.form
            key="form"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            // Without JavaScript the browser posts straight to JaccForms, which shows its own thank-you page.
            action={`https://jaccforms.questlabs.cc/api/f/${formKey}`}
            method="POST"
            className="space-y-5"
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="contact-name" className="mb-1.5 block text-sm font-medium">
                  Your name
                </label>
                <input id="contact-name" autoComplete="name" placeholder="Ada Okafor" aria-invalid={!!errors.name} {...register("name")} className={input} />
                <FieldError message={errors.name?.message} />
              </div>
              <div>
                <label htmlFor="contact-email" className="mb-1.5 block text-sm font-medium">
                  Email
                </label>
                <input
                  id="contact-email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  aria-invalid={!!errors.email}
                  {...register("email")}
                  className={input}
                />
                <FieldError message={errors.email?.message} />
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <span className="mb-1.5 block text-sm font-medium">Topic</span>
                <Select options={topics} value={topic} onChange={(v) => setValue("topic", v, { shouldValidate: true })} aria-label="Topic" />
                <input type="hidden" {...register("topic")} />
                <FieldError message={errors.topic?.message} />
              </div>
              {NEEDS_REFERENCE.has(topic) && (
                <div>
                  <label htmlFor="contact-ref" className="mb-1.5 block text-sm font-medium">
                    Order reference <span className="font-normal text-muted">(optional)</span>
                  </label>
                  <input
                    id="contact-ref"
                    placeholder="e.g. NMJ2K8F4A1B2C3"
                    aria-invalid={!!errors.orderReference}
                    {...register("orderReference")}
                    className={`${input} font-mono uppercase placeholder:normal-case`}
                  />
                  <FieldError message={errors.orderReference?.message} />
                </div>
              )}
            </div>

            <div>
              <label htmlFor="contact-message" className="mb-1.5 block text-sm font-medium">
                Message
              </label>
              <textarea
                id="contact-message"
                rows={5}
                placeholder="How can we help?"
                aria-invalid={!!errors.message}
                {...register("message")}
                className={`${input} resize-y`}
              />
              <FieldError message={errors.message?.message} />
            </div>

            {/* Spam trap: hidden from people, filled in by bots. */}
            <input type="text" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" {...register("_gotcha")} />

            {failure && (
              <p role="alert" className="rounded-2xl bg-red-500/10 p-4 text-sm text-red-600 dark:text-red-400">
                {failure}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-brand py-3.5 text-sm font-semibold text-brand-foreground transition hover:brightness-110 disabled:opacity-60"
            >
              <HugeiconsIcon icon={SentIcon} size={18} />
              {isSubmitting ? "Sending…" : "Send message"}
            </button>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
