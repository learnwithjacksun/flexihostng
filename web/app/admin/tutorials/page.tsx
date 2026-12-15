"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowDown01Icon, ArrowUp01Icon } from "@hugeicons/core-free-icons";
import { Badge, Card, PageHeader, inputCls, smallBtn } from "@/components/admin/ui";
import Select from "@/components/ui/select";
import { Toggle } from "@/components/ui/filters";
import { api } from "@/lib/api-client";
import { TUTORIAL_SERVICES, serviceLabel, thumbUrl, youtubeId, type TutorialService } from "@/lib/tutorials";

type T = { id: string; service: TutorialService; title: string; url: string; videoId: string; order: number; enabled: boolean };

const KEY = ["admin-tutorials"];

function Thumb({ videoId, className = "" }: { videoId: string | null; className?: string }) {
  return videoId ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={thumbUrl(videoId)} alt="" className={`aspect-video rounded-xl bg-surface object-cover ${className}`} />
  ) : (
    <div className={`aspect-video rounded-xl bg-surface ${className}`} />
  );
}

function AddForm({ onDone }: { onDone: () => void }) {
  const [service, setService] = useState<TutorialService>("numbers");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const id = youtubeId(url);
  const add = useMutation({
    mutationFn: () => api("/api/admin/tutorials", { service, title: title.trim(), url: url.trim() }),
    onSuccess: () => {
      toast.success("Video added");
      setTitle("");
      setUrl("");
      onDone();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <Card>
      <p className="text-lg font-bold">Add a tutorial video</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_200px]">
        <div className="space-y-3">
          <div>
            <p className="mb-1.5 text-sm font-medium">Service</p>
            <Select
              size="lg"
              value={service}
              onChange={(v) => setService(v as TutorialService)}
              options={TUTORIAL_SERVICES.map((s) => ({ value: s, label: serviceLabel[s] }))}
            />
          </div>
          <div>
            <p className="mb-1.5 text-sm font-medium">Title</p>
            <input className={`${inputCls} w-full`} value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. How to buy a number" />
          </div>
          <div>
            <p className="mb-1.5 text-sm font-medium">YouTube link</p>
            <input className={`${inputCls} w-full`} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" />
            {url.trim() && !id && <p className="mt-1 px-1 text-xs text-red-500">That doesn&apos;t look like a YouTube link.</p>}
          </div>
          <button
            type="button"
            disabled={!title.trim() || !id || add.isPending}
            onClick={() => add.mutate()}
            className="rounded-full bg-ink px-6 py-2.5 text-sm font-semibold text-ink-foreground disabled:opacity-50"
          >
            {add.isPending ? "Adding…" : "Add video"}
          </button>
        </div>
        <Thumb videoId={id} className="w-full self-start" />
      </div>
    </Card>
  );
}

function Row({ t, first, last, onChange }: { t: T; first: boolean; last: boolean; onChange: () => void }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(t.title);
  const [url, setUrl] = useState(t.url);
  const patch = useMutation({
    mutationFn: (body: Record<string, unknown>) => api(`/api/admin/tutorials/${t.id}`, body, "PATCH"),
    onSuccess: () => {
      onChange();
      setEditing(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: () => api(`/api/admin/tutorials/${t.id}`, undefined, "DELETE"),
    onSuccess: onChange,
    onError: (e: Error) => toast.error(e.message),
  });
  const urlOk = youtubeId(url) !== null;

  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-border p-4 last:border-b-0">
      <Thumb videoId={editing ? youtubeId(url) ?? t.videoId : t.videoId} className="w-32 shrink-0" />
      <div className="min-w-0 flex-1 basis-56">
        {editing ? (
          <div className="space-y-2">
            <input className={`${inputCls} w-full`} value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} aria-label="Title" />
            <input className={`${inputCls} w-full`} value={url} onChange={(e) => setUrl(e.target.value)} aria-label="YouTube link" />
            {!urlOk && <p className="px-1 text-xs text-red-500">That doesn&apos;t look like a YouTube link.</p>}
            <div className="flex gap-2">
              <button type="button" className={smallBtn} disabled={!title.trim() || !urlOk || patch.isPending} onClick={() => patch.mutate({ title: title.trim(), url: url.trim() })}>
                Save
              </button>
              <button type="button" className={smallBtn} onClick={() => { setEditing(false); setTitle(t.title); setUrl(t.url); }}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate text-sm font-semibold">{t.title}</p>
              {!t.enabled && <Badge tone="gray">Hidden</Badge>}
            </div>
            <a href={t.url} target="_blank" rel="noopener noreferrer" className="block truncate text-xs text-muted hover:underline">
              {t.url}
            </a>
          </>
        )}
      </div>
      {!editing && (
        <div className="flex flex-wrap items-center gap-2">
          <Toggle on={t.enabled} onChange={(v) => patch.mutate({ enabled: v })} label={t.enabled ? "Shown" : "Hidden"} />
          <button type="button" aria-label="Move up" disabled={first || patch.isPending} onClick={() => patch.mutate({ move: "up" })} className={`${smallBtn} !px-2`}>
            <HugeiconsIcon icon={ArrowUp01Icon} size={14} />
          </button>
          <button type="button" aria-label="Move down" disabled={last || patch.isPending} onClick={() => patch.mutate({ move: "down" })} className={`${smallBtn} !px-2`}>
            <HugeiconsIcon icon={ArrowDown01Icon} size={14} />
          </button>
          <button type="button" className={smallBtn} onClick={() => setEditing(true)}>
            Edit
          </button>
          <button type="button" className={`${smallBtn} text-red-500`} disabled={remove.isPending} onClick={() => confirm(`Delete "${t.title}"?`) && remove.mutate()}>
            Delete
          </button>
        </div>
      )}
    </div>
  );
}

export default function AdminTutorials() {
  const queryClient = useQueryClient();
  const { data, isPending } = useQuery({ queryKey: KEY, queryFn: () => api<{ items: T[] }>("/api/admin/tutorials") });
  const refresh = () => queryClient.invalidateQueries({ queryKey: KEY });
  const items = data?.items ?? [];

  return (
    <div className="max-w-4xl">
      <PageHeader
        title="Tutorials"
        subtitle="YouTube how-to videos. They show on the landing page and on each service's page. Add as many as you like per service."
      />
      <AddForm onDone={refresh} />

      {isPending && <p className="mt-6 text-muted">Loading…</p>}

      {TUTORIAL_SERVICES.map((s) => {
        const group = items.filter((t) => t.service === s);
        return (
          <section key={s} className="mt-8">
            <div className="mb-3 flex items-center gap-2">
              <h2 className="text-lg font-bold">{serviceLabel[s]}</h2>
              <Badge>{group.length}</Badge>
            </div>
            {group.length === 0 ? (
              !isPending && <p className="rounded-3xl border border-dashed border-border p-5 text-center text-sm text-muted">No videos yet.</p>
            ) : (
              <div className="overflow-hidden rounded-3xl border border-border bg-surface">
                {group.map((t, i) => (
                  <Row key={`${t.id}-${t.title}-${t.url}-${t.enabled}`} t={t} first={i === 0} last={i === group.length - 1} onChange={refresh} />
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
