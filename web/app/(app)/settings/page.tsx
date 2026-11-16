"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import RequireAuth from "@/components/require-auth";
import { phoneSchema, type PhoneInput } from "@/lib/validation";
import type { Me } from "@/lib/use-me";

function SettingsForm({ me }: { me: Me }) {
  const queryClient = useQueryClient();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<PhoneInput>({
    resolver: zodResolver(phoneSchema),
    defaultValues: { phone: me.phone?.replace(/^\+234/, "") ?? "" },
  });

  const save = useMutation({
    mutationFn: async (v: { phone: string }) => {
      const res = await fetch("/api/user/phone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(v),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not save");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["me"] });
      toast.success("Phone number updated");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="max-w-lg">
      <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
      <p className="mt-2 text-muted">Manage your account details.</p>

      <div className="mt-8 space-y-6">
        <div>
          <label className="text-sm font-medium">Email</label>
          <p className="mt-2 rounded-full border border-border bg-surface px-5 py-3 text-[15px] text-muted">
            {me.email}
          </p>
        </div>

        <form onSubmit={handleSubmit((v) => save.mutate({ phone: v.phone }))}>
          <label htmlFor="phone" className="text-sm font-medium">
            Phone number
          </label>
          <p className="mt-1 text-xs text-muted">
            Required to generate your payment account. Never shared.
          </p>
          <div className="mt-2 flex items-center rounded-full border border-border bg-surface focus-within:border-brand">
            <span className="select-none border-r border-border py-3 pl-5 pr-3 text-[15px] text-muted">
              +234
            </span>
            <input
              id="phone"
              type="tel"
              inputMode="tel"
              placeholder="801 234 5678"
              {...register("phone")}
              className="min-w-0 flex-1 bg-transparent px-3 py-3 text-[15px] outline-none"
            />
          </div>
          {errors.phone && <p className="mt-2 px-2 text-xs text-red-500">{errors.phone.message}</p>}
          <button
            type="submit"
            disabled={save.isPending}
            className="mt-4 rounded-full bg-ink px-6 py-3 text-sm font-semibold text-ink-foreground disabled:opacity-60"
          >
            {save.isPending ? "Saving…" : "Save changes"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  return <RequireAuth>{(me) => <SettingsForm me={me} />}</RequireAuth>;
}
