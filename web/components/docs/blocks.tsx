import type { RequestSpec } from "@/lib/docs-samples";
import { pretty, requestTabs } from "@/lib/docs-samples";
import CodeBlock from "./code-block";
import CodeTabs from "./code-tabs";

/** A documentation section: anchor heading + body. */
export function DocSection({ id, title, children, level = 2 }: { id: string; title: string; children: React.ReactNode; level?: 2 | 3 }) {
  const H = level === 2 ? "h2" : "h3";
  return (
    <section id={id} className="scroll-mt-40 lg:scroll-mt-24">
      <H className={level === 2 ? "text-2xl font-bold tracking-tight sm:text-3xl" : "text-xl font-bold tracking-tight"}>
        <a href={`#${id}`} className="group inline-flex items-center gap-2">
          {title}
          <span className="text-base font-normal text-muted opacity-0 transition group-hover:opacity-100" aria-hidden>
            #
          </span>
        </a>
      </H>
      <div className="docs-prose mt-4 space-y-4 text-[15px] leading-relaxed text-foreground/85">{children}</div>
    </section>
  );
}

export function Code({ children }: { children: React.ReactNode }) {
  return <code className="rounded-md bg-surface px-1.5 py-0.5 font-mono text-[0.85em] text-foreground">{children}</code>;
}

export function Callout({ tone = "info", title, children }: { tone?: "info" | "warn"; title?: string; children: React.ReactNode }) {
  const cls = tone === "warn" ? "border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200" : "border-brand/25 bg-brand/5";
  return (
    <div className={`rounded-2xl border p-4 text-sm leading-relaxed ${cls}`}>
      {title && <p className="mb-1 font-semibold">{title}</p>}
      {children}
    </div>
  );
}

export type Param = { name: string; type: string; required?: boolean; description: React.ReactNode };

export function ParamTable({ title, params }: { title: string; params: Param[] }) {
  return (
    <div>
      <p className="mb-2 text-sm font-semibold">{title}</p>
      <div className="overflow-hidden rounded-2xl border border-border">
        {params.map((p) => (
          <div key={p.name} className="border-b border-border px-4 py-3 last:border-b-0">
            <div className="flex flex-wrap items-center gap-2">
              <code className="font-mono text-[13px] font-semibold">{p.name}</code>
              <span className="text-xs text-muted">{p.type}</span>
              {p.required ? (
                <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-red-600">required</span>
              ) : (
                <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted">optional</span>
              )}
            </div>
            <p className="mt-1 text-sm text-foreground/75">{p.description}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

const METHOD_STYLE: Record<string, string> = {
  GET: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  POST: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
};

export function MethodPath({ method, path }: { method: string; path: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2 overflow-x-auto rounded-xl border border-border bg-surface px-3 py-2">
      <span className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-xs font-bold ${METHOD_STYLE[method] ?? ""}`}>{method}</span>
      <code className="whitespace-nowrap font-mono text-[13px]">/api/v1{path}</code>
    </div>
  );
}

/** One API endpoint: method + path, description, parameters, request samples and a response example. */
export function Endpoint({
  id,
  title,
  method,
  path,
  children,
  params,
  query,
  request,
  response,
  responseTitle = "Response · 200",
}: {
  id: string;
  title: string;
  method: "GET" | "POST";
  path: string;
  children?: React.ReactNode;
  params?: Param[];
  query?: Param[];
  request: RequestSpec;
  response: unknown;
  responseTitle?: string;
}) {
  return (
    <DocSection id={id} title={title} level={3}>
      <MethodPath method={method} path={path} />
      {children}
      {query && <ParamTable title="Query parameters" params={query} />}
      {params && <ParamTable title="Body parameters (JSON)" params={params} />}
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="min-w-0">
          <CodeTabs tabs={requestTabs(request)} title="Request" group="lang" />
        </div>
        <div className="min-w-0">
          <CodeBlock code={pretty(response)} lang="json" title={responseTitle} />
        </div>
      </div>
    </DocSection>
  );
}
