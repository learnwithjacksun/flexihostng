import type { CodeTab } from "@/components/docs/code-tabs";
import { siteUrl } from "@/lib/site";

/** Public base URL shown in the docs (never localhost, even when the docs are built locally). */
export function apiOrigin() {
  const url = siteUrl();
  return /localhost|127\.0\.0\.1/.test(url) ? "https://flexihost.ng" : url;
}
export const apiBase = () => `${apiOrigin()}/api/v1`;

export type RequestSpec = {
  method: "GET" | "POST";
  path: string;
  query?: Record<string, string>;
  body?: Record<string, unknown>;
  /** Show the Idempotency-Key header (purchases). */
  idempotent?: boolean;
};

const qs = (q?: Record<string, string>) => (q && Object.keys(q).length ? `?${new URLSearchParams(q)}` : "");
const pyLiteral = (v: unknown): string =>
  typeof v === "string" ? JSON.stringify(v) : typeof v === "number" ? String(v) : JSON.stringify(v);
const phpLiteral = (v: unknown): string => (typeof v === "string" ? `'${v.replace(/'/g, "\\'")}'` : String(v));

function curl(spec: RequestSpec, base: string) {
  const parts: { text: string; mark?: boolean }[] = [
    { text: `curl${spec.method === "POST" ? " -X POST" : ""} "${base}${spec.path}${qs(spec.query)}"` },
    { text: `  -H "Authorization: Bearer $FLEXIHOST_API_KEY"` },
  ];
  if (spec.body) parts.push({ text: `  -H "Content-Type: application/json"` });
  if (spec.idempotent) parts.push({ text: `  -H "Idempotency-Key: order-1001"`, mark: true });
  if (spec.body) parts.push({ text: `  -d '${JSON.stringify(spec.body)}'` });
  // The marker goes after the continuation backslash, with two spaces: "\ " escapes one, and "#" only starts a
  // comment at the start of a word. It is stripped from both the rendered block and the copied text.
  return parts
    .map((p, i) => `${p.text}${i < parts.length - 1 ? " \\" : ""}${p.mark ? "  # [!code highlight]" : ""}`)
    .join("\n");
}

function javascript(spec: RequestSpec, base: string) {
  const headers = [`    Authorization: \`Bearer \${process.env.FLEXIHOST_API_KEY}\`,`];
  if (spec.body) headers.push(`    "Content-Type": "application/json",`);
  if (spec.idempotent) headers.push(`    "Idempotency-Key": "order-1001", // [!code highlight]`);
  const opts = [
    ...(spec.method === "POST" ? [`  method: "POST",`] : []),
    `  headers: {`,
    ...headers,
    `  },`,
    ...(spec.body ? [`  body: JSON.stringify(${JSON.stringify(spec.body)}),`] : []),
  ];
  return [
    `const res = await fetch("${base}${spec.path}${qs(spec.query)}", {`,
    ...opts,
    `});`,
    `const json = await res.json();`,
    `if (!res.ok) throw new Error(json.error.message);`,
    `console.log(json.data);`,
  ].join("\n");
}

function python(spec: RequestSpec, base: string) {
  const headers = [`        "Authorization": f"Bearer {os.environ['FLEXIHOST_API_KEY']}",`];
  if (spec.idempotent) headers.push(`        "Idempotency-Key": "order-1001",  # [!code highlight]`);
  const args = [`    "${base}${spec.path}",`];
  if (spec.query) args.push(`    params={${Object.entries(spec.query).map(([k, v]) => `"${k}": ${pyLiteral(v)}`).join(", ")}},`);
  if (spec.body) args.push(`    json={${Object.entries(spec.body).map(([k, v]) => `"${k}": ${pyLiteral(v)}`).join(", ")}},`);
  args.push(`    headers={`, ...headers, `    },`, `    timeout=60,`);
  return [
    `import os`,
    `import requests`,
    ``,
    `res = requests.${spec.method.toLowerCase()}(`,
    ...args,
    `)`,
    `data = res.json()`,
    `if not res.ok:`,
    `    raise Exception(data["error"]["message"])`,
    `print(data["data"])`,
  ].join("\n");
}

function php(spec: RequestSpec, base: string) {
  const headers = [`    'Authorization: Bearer ' . getenv('FLEXIHOST_API_KEY'),`];
  if (spec.body) headers.push(`    'Content-Type: application/json',`);
  if (spec.idempotent) headers.push(`    'Idempotency-Key: order-1001', // [!code highlight]`);
  const lines = [
    `<?php`,
    `$ch = curl_init('${base}${spec.path}${qs(spec.query)}');`,
    `curl_setopt_array($ch, [`,
    `  CURLOPT_RETURNTRANSFER => true,`,
    `  CURLOPT_TIMEOUT => 60,`,
    `  CURLOPT_HTTPHEADER => [`,
    ...headers.map((h) => `  ${h}`),
    `  ],`,
  ];
  if (spec.method === "POST") {
    lines.push(`  CURLOPT_POST => true,`);
    if (spec.body) {
      lines.push(
        `  CURLOPT_POSTFIELDS => json_encode([${Object.entries(spec.body).map(([k, v]) => `'${k}' => ${phpLiteral(v)}`).join(", ")}]),`,
      );
    }
  }
  lines.push(
    `]);`,
    `$data = json_decode(curl_exec($ch), true);`,
    `$status = curl_getinfo($ch, CURLINFO_HTTP_CODE);`,
    `if ($status >= 400) throw new Exception($data['error']['message']);`,
    `print_r($data['data']);`,
  );
  return lines.join("\n");
}

/** cURL / JavaScript / Python / PHP versions of one request, ready for <CodeTabs group="lang">. */
export function requestTabs(spec: RequestSpec): CodeTab[] {
  const base = apiBase();
  return [
    { label: "cURL", lang: "bash", code: curl(spec, base) },
    { label: "JavaScript", lang: "javascript", code: javascript(spec, base) },
    { label: "Python", lang: "python", code: python(spec, base) },
    { label: "PHP", lang: "php", code: php(spec, base) },
  ];
}

export const pretty = (value: unknown) => JSON.stringify(value, null, 2);
