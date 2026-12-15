import type { Metadata } from "next";
import Link from "next/link";
import CodeBlock from "@/components/docs/code-block";
import CodeTabs from "@/components/docs/code-tabs";
import DocsNav, { type NavGroup } from "@/components/docs/docs-nav";
import { Callout, Code, DocSection, Endpoint, ParamTable } from "@/components/docs/blocks";
import { apiBase, pretty } from "@/lib/docs-samples";
import { AUTO_DISABLE_AFTER, MAX_ATTEMPTS } from "@/lib/webhooks";
import { DEFAULT_API_RATE_LIMIT } from "@/lib/settings";

export const metadata: Metadata = {
  title: "API documentation",
  description:
    "FlexiHost developer API: buy foreign numbers, social media boosting and accounts from your own app, with signed webhooks for order updates.",
  alternates: { canonical: "/docs" },
};

// ---- Example data (shared by several sections) ----

const T0 = "2026-12-11T10:15:00.000Z";
const numberOrder = {
  id: "6759a2c1f4e8b2a1c3d4e5f6",
  reference: "NMJ2K8F4A1B2C3",
  client_ref: "order-1001",
  kind: "numbers",
  status: "active",
  title: "WhatsApp number (United States)",
  quantity: 1,
  price_kobo: 125000,
  currency: "NGN",
  refunded: false,
  source: "api",
  created_at: T0,
  updated_at: T0,
  number: { phone: "+14155550132", code: null, service: "wa", country: "187", expires_at: "2026-12-11T10:35:00.000Z" },
};
const completedNumber = { ...numberOrder, status: "completed", updated_at: "2026-12-11T10:16:42.000Z", number: { ...numberOrder.number, code: "482913" } };
const boostOrder = {
  id: "6759a3d0f4e8b2a1c3d4e601",
  reference: "BMJ2KA1X9F3D21",
  client_ref: null,
  kind: "boosting",
  status: "active",
  title: "Instagram Followers [HQ, 30-day refill]",
  quantity: 1000,
  price_kobo: 450000,
  currency: "NGN",
  refunded: false,
  source: "api",
  created_at: T0,
  updated_at: T0,
  boosting: { service_id: "6740c1aa9d2e3f4a5b6c7d8e", link: "https://instagram.com/yourbrand", remains: null, provider_status: null },
};
const accountsOrder = {
  id: "6759a4f2f4e8b2a1c3d4e612",
  reference: "AMJ2KB7Q2C8E90",
  client_ref: null,
  kind: "accounts",
  status: "completed",
  title: "USA Apple ID | Old registered x1",
  quantity: 1,
  price_kobo: 325000,
  currency: "NGN",
  refunded: false,
  source: "api",
  created_at: T0,
  updated_at: T0,
  accounts: { slug: "usa-apple-id-old-registered", credentials: ["email@example.com:password123:recovery@example.com"] },
};

const nav: NavGroup[] = [
  {
    title: "Getting started",
    items: [
      { id: "introduction", label: "Introduction" },
      { id: "quick-start", label: "Quick start" },
      { id: "authentication", label: "Authentication" },
      { id: "errors", label: "Errors" },
      { id: "rate-limits", label: "Rate limits" },
      { id: "idempotency", label: "Idempotency" },
      { id: "conventions", label: "Amounts, dates & paging" },
    ],
  },
  {
    title: "API reference",
    items: [
      { id: "order-object", label: "The order object" },
      { id: "balance", label: "Balance" },
      { id: "numbers", label: "Foreign Numbers" },
      { id: "boosting", label: "Social media boosting" },
      { id: "accounts", label: "Social media accounts" },
      { id: "orders", label: "Orders" },
    ],
  },
  {
    title: "Webhooks",
    items: [
      { id: "webhooks", label: "Overview & setup" },
      { id: "webhook-events", label: "Events" },
      { id: "webhook-payload", label: "Payload & headers" },
      { id: "webhook-signatures", label: "Verify signatures" },
      { id: "webhook-retries", label: "Retries & ordering" },
    ],
  },
  {
    title: "More",
    items: [
      { id: "changelog", label: "Changelog" },
      { id: "support", label: "Support" },
    ],
  },
];

// ---- Hand-written samples ----

const quickStartJs = `const API = "${apiBase()}";
const headers = {
  Authorization: \`Bearer \${process.env.FLEXIHOST_API_KEY}\`, // [!code highlight]
  "Content-Type": "application/json",
};

// 1. Rent a WhatsApp number in the United States
const res = await fetch(\`\${API}/orders/numbers\`, {
  method: "POST",
  headers: { ...headers, "Idempotency-Key": "order-1001" }, // [!code highlight]
  body: JSON.stringify({ service: "wa", country: "187" }),
});
const { data: order } = await res.json();
console.log("Use this number:", order.number.phone);

// 2. Wait for the SMS code (or receive the order.completed webhook instead)
let current = order;
while (current.status === "active") {
  await new Promise((r) => setTimeout(r, 5000));
  current = (await (await fetch(\`\${API}/orders/\${order.id}\`, { headers })).json()).data;
}
if (current.status === "completed") console.log("Code:", current.number.code); // [!code highlight]
else console.log("No code arrived, you were refunded.");`;

const verifyNode = `import crypto from "node:crypto";
import express from "express";

const app = express();

// Verify against the raw body: the signature covers the exact bytes we sent.
app.post("/webhooks/flexihost", express.raw({ type: "application/json" }), (req, res) => {
  const timestamp = req.get("FlexiHost-Timestamp");
  const signature = req.get("FlexiHost-Signature") ?? "";
  const expected =
    "v1=" +
    crypto
      .createHmac("sha256", process.env.FLEXIHOST_WEBHOOK_SECRET) // [!code highlight]
      .update(\`\${timestamp}.\${req.body}\`) // [!code highlight]
      .digest("hex");

  const valid =
    signature.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  const recent = Math.abs(Date.now() / 1000 - Number(timestamp)) < 300; // 5 minutes
  if (!valid || !recent) return res.status(400).send("Invalid signature");

  const event = JSON.parse(req.body);
  // Deliveries can repeat: ignore event ids you have already handled.
  if (event.type === "order.completed" && event.data.order.kind === "numbers") {
    console.log("SMS code:", event.data.order.number.code);
  }
  res.sendStatus(200); // answer fast; do slow work in the background
});

app.listen(3000);`;

const verifyPython = `import hashlib, hmac, json, os, time
from flask import Flask, request, abort

app = Flask(__name__)
SECRET = os.environ["FLEXIHOST_WEBHOOK_SECRET"].encode()

@app.post("/webhooks/flexihost")
def flexihost_webhook():
    timestamp = request.headers.get("FlexiHost-Timestamp", "")
    signature = request.headers.get("FlexiHost-Signature", "")
    body = request.get_data()  # raw bytes, not the parsed JSON
    digest = hmac.new(SECRET, timestamp.encode() + b"." + body, hashlib.sha256).hexdigest()  # [!code highlight]
    expected = "v1=" + digest

    if not hmac.compare_digest(signature, expected) or abs(time.time() - int(timestamp or 0)) > 300:
        abort(400)

    event = json.loads(body)
    if event["type"] == "order.refunded":
        print("Refunded:", event["data"]["order"]["reference"], event["data"].get("reason"))
    return "", 200`;

const verifyPhp = `<?php
$secret    = getenv('FLEXIHOST_WEBHOOK_SECRET');
$timestamp = $_SERVER['HTTP_FLEXIHOST_TIMESTAMP'] ?? '';
$signature = $_SERVER['HTTP_FLEXIHOST_SIGNATURE'] ?? '';
$body      = file_get_contents('php://input'); // raw body

$expected = 'v1=' . hash_hmac('sha256', $timestamp . '.' . $body, $secret); // [!code highlight]

if (!hash_equals($expected, $signature) || abs(time() - (int) $timestamp) > 300) {
    http_response_code(400);
    exit('Invalid signature');
}

$event = json_decode($body, true);
if ($event['type'] === 'order.completed') {
    // e.g. mark the matching order in your database as delivered
}
http_response_code(200);`;

const webhookRequest = `POST /webhooks/flexihost HTTP/1.1
Host: your-server.com
Content-Type: application/json
User-Agent: FlexiHost-Webhooks/1.0
FlexiHost-Event: order.completed
FlexiHost-Delivery: evt_8f2c1a9b7e6d5c4b3a2f1e0d
FlexiHost-Timestamp: 1797070602
FlexiHost-Signature: v1=5257a869e7ecebeda32affa62cdca3fa51cad7e77a0e56ff536d0ce8e108d8bd`;

const errorCodes: [string, string, string][] = [
  ["unauthorized", "401", "Missing, invalid or revoked API key."],
  ["api_disabled", "403 / 503", "API access is off for your account (403), or the API is temporarily unavailable (503)."],
  ["rate_limited", "429", "Too many requests from this key this minute. Wait for Retry-After seconds."],
  ["invalid_request", "400", "A parameter is missing or wrong. The message says which one."],
  ["not_found", "404", "The order or endpoint doesn't exist (or isn't yours)."],
  ["not_available", "400 / 404", "Out of stock, or the service is no longer offered."],
  ["insufficient_balance", "402", "Your wallet can't cover this order. Fund it on the website."],
  ["cannot_cancel", "409", "The order can't be cancelled anymore (for example, a code already arrived)."],
  ["provider_error", "502", "Our supplier rejected the order. You were refunded automatically; see order_id."],
  ["service_unavailable", "503", "This product is temporarily unavailable."],
  ["internal_error", "500", "Something went wrong on our side. Safe to retry with the same Idempotency-Key."],
];

const statuses: [string, string][] = [
  ["processing", "Created a moment ago and being placed with the supplier."],
  ["active", "In progress: a number waiting for its SMS, or a boost being delivered."],
  ["completed", "Done: the code arrived, the boost finished or the accounts were delivered."],
  ["refunded", "Didn't go through (no code, cancelled, supplier failure); the full price is back in your wallet."],
  ["review", "The supplier's answer was unclear. Our team checks it and refunds you if it didn't go through."],
  ["failed", "The supplier rejected it. It moves to refunded straight away."],
];

const events: [string, string][] = [
  ["order.completed", "A number received its SMS code (number.code), a boost was fully delivered, or accounts were delivered (fetch the order to read the credentials)."],
  ["order.refunded", "The order was refunded in full. data.reason is expired, cancelled, provider_cancelled, failed or admin; data.refund_kobo is the amount."],
  ["order.partial", "A boost was only partly delivered. The order is completed and data.refund_kobo (the undelivered part) is back in your wallet."],
  ["order.review", "The supplier's answer was unclear and our team is checking. You'll get order.refunded if it didn't go through."],
  ["webhook.test", "Sent when you press \"Send test event\" on your Developers page."],
];

export default function DocsPage() {
  const base = apiBase();
  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 pb-24 sm:px-6">
      <div className="border-b border-border pb-10 pt-12 sm:pt-16">
        <p className="text-sm font-semibold text-brand">Developers</p>
        <h1 className="mt-2 text-4xl font-bold tracking-tight sm:text-5xl">FlexiHost API</h1>
        <p className="mt-4 max-w-2xl text-lg text-muted">
          Buy foreign numbers, social media boosting and ready-to-use accounts from your own app or website, and get signed webhooks when
          orders change.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/developers" className="rounded-full bg-ink px-5 py-3 text-sm font-semibold text-ink-foreground">
            Get your API key
          </Link>
          <a href="#quick-start" className="rounded-full border border-border px-5 py-3 text-sm font-semibold hover:bg-surface">
            Quick start
          </a>
        </div>
      </div>

      <div className="lg:grid lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-12">
        <aside className="lg:pt-10">
          <DocsNav groups={nav} />
        </aside>

        <article className="min-w-0 space-y-16 pt-8 lg:pt-10">
          {/* ---------------- Getting started ---------------- */}
          <DocSection id="introduction" title="Introduction">
            <p>
              The FlexiHost API is a JSON REST API. Everything you can buy on the website, you can buy with the API: it uses the same account, the
              same wallet and the <b>same prices</b>. Orders you place through the API appear in <Link href="/orders" className="font-semibold text-brand hover:underline">My orders</Link> too.
            </p>
            <div className="flex min-w-0 items-center gap-2 overflow-x-auto rounded-xl border border-border bg-surface px-3 py-2.5">
              <span className="shrink-0 text-xs font-semibold uppercase tracking-wide text-muted">Base URL</span>
              <code className="whitespace-nowrap font-mono text-[13px]">{base}</code>
            </div>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>Send and receive JSON. Successful responses wrap results in <Code>data</Code>.</li>
              <li>Authenticate every request with your API key.</li>
              <li>All money is in kobo (₦1 = 100 kobo), all times in UTC (ISO 8601).</li>
              <li>Purchases are charged to your wallet. Fund it on the website; there is no separate API balance.</li>
            </ul>
            <Callout tone="warn" title="Live from the first request">
              There is no test mode: orders are real and charged to your wallet. Try the free read endpoints first, then a cheap order.
            </Callout>
          </DocSection>

          <DocSection id="quick-start" title="Quick start">
            <ol className="list-decimal space-y-1.5 pl-5">
              <li>
                Sign in and create a key on your <Link href="/developers" className="font-semibold text-brand hover:underline">Developers page</Link>.
                Save it as an environment variable, e.g. <Code>FLEXIHOST_API_KEY</Code>.
              </li>
              <li>Check your balance to confirm the key works.</li>
              <li>Place an order, then wait for it to finish by polling or with a webhook.</li>
            </ol>
            <CodeBlock code={`curl ${base}/balance \\\n  -H "Authorization: Bearer $FLEXIHOST_API_KEY"`} lang="bash" title="Check your balance" />
            <CodeBlock code={pretty({ data: { balance_kobo: 2500000, currency: "NGN" } })} lang="json" title="Response · 200" />
            <p>A full flow in JavaScript (Node 18+): rent a number, wait for the code, and handle a refund.</p>
            <CodeBlock code={quickStartJs} lang="javascript" title="rent-number.mjs" />
          </DocSection>

          <DocSection id="authentication" title="Authentication">
            <p>
              Send your key in the <Code>Authorization</Code> header as a Bearer token. Keys start with <Code>fh_live_</Code>.
            </p>
            <CodeBlock code={`Authorization: Bearer fh_live_4q9Yk2...`} lang="http" title="Header" />
            <ul className="list-disc space-y-1.5 pl-5">
              <li>A key can do anything your account can: place orders and spend your balance. Treat it like a password.</li>
              <li>
                Use keys <b>only on your server</b>. Never put them in a website, mobile app or public repository. Browser requests are not supported
                (no CORS).
              </li>
              <li>You can have up to 5 active keys. Revoke a key any time on the Developers page; it stops working immediately.</li>
              <li>We only store a fingerprint of your key, so we can&apos;t show it again. Lost it? Create a new one and revoke the old one.</li>
            </ul>
          </DocSection>

          <DocSection id="errors" title="Errors">
            <p>Errors use the HTTP status code and a JSON body with a stable, machine-readable code:</p>
            <CodeBlock
              code={pretty({ error: { code: "insufficient_balance", message: "Insufficient wallet balance" } })}
              lang="json"
              title="Response · 402"
            />
            <div className="overflow-x-auto rounded-2xl border border-border">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="bg-surface text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-4 py-3 font-semibold">code</th>
                    <th className="px-4 py-3 font-semibold">HTTP</th>
                    <th className="px-4 py-3 font-semibold">Meaning</th>
                  </tr>
                </thead>
                <tbody>
                  {errorCodes.map(([code, status, meaning]) => (
                    <tr key={code} className="border-t border-border align-top">
                      <td className="px-4 py-3 font-mono text-[13px] font-semibold">{code}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted">{status}</td>
                      <td className="px-4 py-3">{meaning}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>
              When a purchase fails after we created the order, the error also includes <Code>order_id</Code> so you can look it up. If the
              supplier&apos;s answer is unclear, a purchase returns <b>202</b> with the order in status <Code>review</Code> instead of an error.
            </p>
          </DocSection>

          <DocSection id="rate-limits" title="Rate limits">
            <p>
              Each key can make <b>{DEFAULT_API_RATE_LIMIT} requests per minute</b> by default. Every response tells you where you stand:
            </p>
            <CodeBlock
              code={`X-RateLimit-Limit: ${DEFAULT_API_RATE_LIMIT}\nX-RateLimit-Remaining: 117\nX-RateLimit-Reset: 1797070620`}
              lang="http"
              title="Response headers"
            />
            <p>
              Over the limit you get <b>429</b> <Code>rate_limited</Code> with a <Code>Retry-After</Code> header (seconds). Wait that long before
              retrying. Need more? <Link href="/#contact" className="font-semibold text-brand hover:underline">Contact us</Link>.
            </p>
          </DocSection>

          <DocSection id="idempotency" title="Idempotency">
            <p>
              Networks fail. To retry a purchase safely, send an <Code>Idempotency-Key</Code> header (up to 64 characters, e.g. your own order
              number). If we&apos;ve already seen that key for your account, you get the <b>original order back</b> with status <b>200</b> and an{" "}
              <Code>Idempotent-Replayed: true</Code> header, and you are not charged again.
            </p>
            <CodeTabs
              group="lang"
              title="Safe retry"
              tabs={[
                {
                  label: "cURL",
                  lang: "bash",
                  code: `curl -X POST ${base}/orders/numbers \\\n  -H "Authorization: Bearer $FLEXIHOST_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -H "Idempotency-Key: order-1001" \\  # [!code highlight]\n  -d '{"service":"wa","country":"187"}'`,
                },
                {
                  label: "JavaScript",
                  lang: "javascript",
                  code: `// Same key on every retry of the same order: you are only charged once.
const idempotencyKey = \`order-\${myOrder.id}\`; // [!code highlight]

async function buyNumber() {
  return fetch("${base}/orders/numbers", {
    method: "POST",
    headers: {
      Authorization: \`Bearer \${process.env.FLEXIHOST_API_KEY}\`,
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey, // [!code highlight]
    },
    body: JSON.stringify({ service: "wa", country: "187" }),
  });
}`,
                },
              ]}
            />
            <Callout title="One key per order">
              Keys are kept with the order, so reusing a key always means &quot;that same order&quot;. Use a new key for every new purchase.
            </Callout>
          </DocSection>

          <DocSection id="conventions" title="Amounts, dates & paging">
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <b>Money</b> is an integer number of kobo in fields ending in <Code>_kobo</Code>. <Code>125000</Code> is ₦1,250.00.{" "}
                <Code>currency</Code> is always <Code>NGN</Code>.
              </li>
              <li>
                <b>Times</b> are ISO 8601 strings in UTC, e.g. <Code>{T0}</Code>.
              </li>
              <li>
                <b>IDs</b> are strings. Order ids are 24 characters; the human-friendly <Code>reference</Code> is what you see on the website.
              </li>
              <li>
                <b>Paging:</b> list endpoints take <Code>page</Code> (from 1) and return <Code>page</Code> and <Code>total_pages</Code>.
              </li>
            </ul>
          </DocSection>

          {/* ---------------- Reference ---------------- */}
          <DocSection id="order-object" title="The order object">
            <p>Every purchase returns an order. The fields are the same for every product, plus one block for the product type.</p>
            <ParamTable
              title="Fields"
              params={[
                { name: "id", type: "string", required: true, description: "Use it with GET /orders/{id}." },
                { name: "reference", type: "string", required: true, description: "Short reference shown on the website and receipts." },
                { name: "client_ref", type: "string | null", required: true, description: "Your Idempotency-Key, if you sent one." },
                { name: "kind", type: "numbers | boosting | accounts", required: true, description: "Which product it is." },
                { name: "status", type: "string", required: true, description: "See the table below." },
                { name: "price_kobo", type: "integer", required: true, description: "What you paid, in kobo." },
                { name: "refunded", type: "boolean", required: true, description: "True once any refund was made (full or partial)." },
                { name: "source", type: "web | bot | api", required: true, description: "Where the order was placed." },
                { name: "number", type: "object", description: "numbers only: phone, code (null until it arrives), service, country, expires_at." },
                { name: "boosting", type: "object", description: "boosting only: service_id, link, remains (undelivered quantity), provider_status." },
                { name: "accounts", type: "object", description: "accounts only: slug, credentials (only on purchase and GET /orders/{id})." },
              ]}
            />
            <div className="overflow-hidden rounded-2xl border border-border">
              {statuses.map(([s, d]) => (
                <div key={s} className="flex flex-col gap-1 border-b border-border px-4 py-3 last:border-b-0 sm:flex-row sm:gap-4">
                  <code className="w-28 shrink-0 font-mono text-[13px] font-semibold">{s}</code>
                  <span className="text-sm text-foreground/75">{d}</span>
                </div>
              ))}
            </div>
            <CodeBlock code={pretty({ data: numberOrder })} lang="json" title="Example: a number waiting for its code" />
          </DocSection>

          <Endpoint
            id="balance"
            title="Get your balance"
            method="GET"
            path="/balance"
            request={{ method: "GET", path: "/balance" }}
            response={{ data: { balance_kobo: 2500000, currency: "NGN" } }}
          >
            <p>Your wallet balance. Top up on the website; API purchases are paid from this balance.</p>
          </Endpoint>

          <DocSection id="numbers" title="Foreign Numbers">
            <p>
              Rent a phone number to receive one SMS verification code (OTP). Each number is valid for <b>20 minutes</b> (see{" "}
              <Code>number.expires_at</Code>). If no code arrives in time, the number is cancelled and you are refunded automatically. You can also
              cancel earlier. You are only charged when a number is assigned.
            </p>
          </DocSection>

          <Endpoint
            id="numbers-services"
            title="List services"
            method="GET"
            path="/numbers/services"
            request={{ method: "GET", path: "/numbers/services" }}
            response={{ data: [{ code: "wa", name: "WhatsApp" }, { code: "tg", name: "Telegram" }, { code: "go", name: "Google" }] }}
          >
            <p>Apps and websites you can receive codes for. Use <Code>code</Code> when ordering.</p>
          </Endpoint>

          <Endpoint
            id="numbers-countries"
            title="List countries"
            method="GET"
            path="/numbers/countries"
            request={{ method: "GET", path: "/numbers/countries" }}
            response={{ data: [{ id: "187", name: "United States", iso: "US" }, { id: "16", name: "United Kingdom", iso: "GB" }] }}
          >
            <p>Countries numbers can come from. Use <Code>id</Code> when ordering.</p>
          </Endpoint>

          <Endpoint
            id="numbers-price"
            title="Check price and stock"
            method="GET"
            path="/numbers/price"
            query={[
              { name: "service", type: "string", required: true, description: "A service code from List services." },
              { name: "country", type: "string", required: true, description: "A country id from List countries." },
            ]}
            request={{ method: "GET", path: "/numbers/price", query: { service: "wa", country: "187" } }}
            response={{ data: { service: "wa", country: "187", price_kobo: 125000, currency: "NGN", available: 96 } }}
          >
            <p>
              The current price and how many numbers are in stock. Prices follow live stock, so check right before ordering; the price you pay is
              confirmed when you order.
            </p>
          </Endpoint>

          <Endpoint
            id="numbers-order"
            title="Rent a number"
            method="POST"
            path="/orders/numbers"
            params={[
              { name: "service", type: "string", required: true, description: "Service code, e.g. wa for WhatsApp." },
              { name: "country", type: "string", required: true, description: "Country id, e.g. 187 for the United States." },
            ]}
            request={{ method: "POST", path: "/orders/numbers", body: { service: "wa", country: "187" }, idempotent: true }}
            response={{ data: numberOrder }}
            responseTitle="Response · 201"
          >
            <p>
              Returns the order with <Code>number.phone</Code>. Enter that number in the app you&apos;re verifying, then wait for{" "}
              <Code>number.code</Code>: poll <a href="#orders-get" className="font-semibold text-brand hover:underline">Get an order</a> every 5–10
              seconds, or listen for the <Code>order.completed</Code> webhook.
            </p>
          </Endpoint>

          <Endpoint
            id="orders-cancel"
            title="Cancel a number"
            method="POST"
            path="/orders/{id}/cancel"
            request={{ method: "POST", path: `/orders/${numberOrder.id}/cancel` }}
            response={{ data: { ...numberOrder, status: "refunded", refunded: true } }}
          >
            <p>
              Cancel a number that hasn&apos;t received a code yet; the full price goes back to your wallet. Returns <b>409</b>{" "}
              <Code>cannot_cancel</Code> if a code already arrived or the supplier won&apos;t allow it yet (try again shortly).
            </p>
          </Endpoint>

          <DocSection id="boosting" title="Social media boosting">
            <p>
              Order followers, likes, views, comments and shares for a public link. Delivery starts right away and its progress shows in{" "}
              <Code>boosting.provider_status</Code> and <Code>boosting.remains</Code>. If a boost is only partly delivered, the undelivered part is
              refunded (<Code>order.partial</Code>).
            </p>
          </DocSection>

          <Endpoint
            id="boosting-services"
            title="List boosting services"
            method="GET"
            path="/boosting/services"
            query={[
              { name: "category", type: "string", description: "Only services in this exact category." },
              { name: "search", type: "string", description: "Case-insensitive text search in the name and category." },
            ]}
            request={{ method: "GET", path: "/boosting/services", query: { search: "instagram followers" } }}
            response={{
              data: [
                {
                  id: "6740c1aa9d2e3f4a5b6c7d8e",
                  name: "Instagram Followers [HQ, 30-day refill]",
                  category: "Instagram Followers",
                  platform: "instagram",
                  price_per_1000_kobo: 450000,
                  currency: "NGN",
                  min: 100,
                  max: 50000,
                },
              ],
            }}
          >
            <p>
              Prices are per 1,000. An order for <Code>quantity</Code> costs <Code>ceil(price_per_1000_kobo × quantity / 1000)</Code> kobo.
            </p>
          </Endpoint>

          <Endpoint
            id="boosting-order"
            title="Place a boost"
            method="POST"
            path="/orders/boosting"
            params={[
              { name: "service_id", type: "string", required: true, description: "The id from List boosting services." },
              { name: "link", type: "string", required: true, description: "The public post, profile or video to boost." },
              { name: "quantity", type: "integer", required: true, description: "Between the service's min and max." },
            ]}
            request={{
              method: "POST",
              path: "/orders/boosting",
              body: { service_id: "6740c1aa9d2e3f4a5b6c7d8e", link: "https://instagram.com/yourbrand", quantity: 1000 },
              idempotent: true,
            }}
            response={{ data: boostOrder }}
            responseTitle="Response · 201"
          />

          <DocSection id="accounts" title="Social media accounts">
            <p>
              Buy ready-to-use accounts. They are delivered immediately: the purchase response already contains the login details in{" "}
              <Code>accounts.credentials</Code>. Store them securely and change the passwords after logging in.
            </p>
          </DocSection>

          <Endpoint
            id="accounts-categories"
            title="List account categories"
            method="GET"
            path="/accounts/categories"
            request={{ method: "GET", path: "/accounts/categories" }}
            response={{ data: [{ id: "12", name: "Instagram" }, { id: "15", name: "Apple ID / iCloud" }] }}
          />

          <Endpoint
            id="accounts-listings"
            title="List accounts for sale"
            method="GET"
            path="/accounts/listings"
            query={[
              { name: "search", type: "string", description: "Text search, e.g. instagram aged." },
              { name: "category", type: "string", description: "A category id." },
              { name: "page", type: "integer", description: "Page number, from 1." },
            ]}
            request={{ method: "GET", path: "/accounts/listings", query: { category: "15", page: "1" } }}
            response={{
              data: [
                {
                  slug: "usa-apple-id-old-registered",
                  title: "USA Apple ID | Old registered | App Store active",
                  description: "Comes with Apple Music",
                  stock: 16,
                  price_kobo: 325000,
                  currency: "NGN",
                },
              ],
              page: 1,
              total_pages: 3,
            }}
          />

          <Endpoint
            id="accounts-order"
            title="Buy accounts"
            method="POST"
            path="/orders/accounts"
            params={[
              { name: "slug", type: "string", required: true, description: "The listing's slug." },
              { name: "quantity", type: "integer", description: "How many (1–100, default 1). Must not exceed stock." },
            ]}
            request={{ method: "POST", path: "/orders/accounts", body: { slug: "usa-apple-id-old-registered", quantity: 1 }, idempotent: true }}
            response={{ data: accountsOrder }}
            responseTitle="Response · 201"
          />

          <DocSection id="orders" title="Orders">
            <p>Look up orders placed anywhere: the website, the Telegram bot or the API.</p>
          </DocSection>

          <Endpoint
            id="orders-list"
            title="List orders"
            method="GET"
            path="/orders"
            query={[
              { name: "status", type: "string", description: "processing, active, completed, failed, refunded or review." },
              { name: "kind", type: "string", description: "numbers, boosting or accounts." },
              { name: "page", type: "integer", description: "Page number, from 1." },
              { name: "limit", type: "integer", description: "Orders per page, 1–100 (default 20)." },
            ]}
            request={{ method: "GET", path: "/orders", query: { status: "active", limit: "50" } }}
            response={{ data: [numberOrder, boostOrder], page: 1, total_pages: 1, total: 2 }}
          >
            <p>Newest first. Lists never include account credentials; fetch a single order for those.</p>
          </Endpoint>

          <Endpoint
            id="orders-get"
            title="Get an order"
            method="GET"
            path="/orders/{id}"
            request={{ method: "GET", path: `/orders/${numberOrder.id}` }}
            response={{ data: completedNumber }}
          >
            <p>
              The latest state of one order. For orders in progress we check with the supplier first, so this is the call to poll while you wait
              for an SMS code.
            </p>
          </Endpoint>

          {/* ---------------- Webhooks ---------------- */}
          <DocSection id="webhooks" title="Webhooks">
            <p>
              Webhooks are optional. Instead of polling, give us a URL and we&apos;ll send a signed <Code>POST</Code> when one of your orders changes,
              whether it was placed on the website, in the Telegram bot or through the API.
            </p>
            <ol className="list-decimal space-y-1.5 pl-5">
              <li>
                On your <Link href="/developers" className="font-semibold text-brand hover:underline">Developers page</Link>, enter a public{" "}
                <Code>https://</Code> URL and choose the events you want.
              </li>
              <li>Copy the signing secret and keep it on your server.</li>
              <li>Press &quot;Send test event&quot; and check that your server answers with a 2xx status.</li>
            </ol>
          </DocSection>

          <DocSection id="webhook-events" title="Events" level={3}>
            <div className="overflow-hidden rounded-2xl border border-border">
              {events.map(([e, d]) => (
                <div key={e} className="flex flex-col gap-1 border-b border-border px-4 py-3 last:border-b-0 sm:flex-row sm:gap-4">
                  <code className="w-40 shrink-0 font-mono text-[13px] font-semibold">{e}</code>
                  <span className="text-sm text-foreground/75">{d}</span>
                </div>
              ))}
            </div>
          </DocSection>

          <DocSection id="webhook-payload" title="Payload & headers" level={3}>
            <p>
              The body is JSON with the event <Code>id</Code>, <Code>type</Code>, <Code>created</Code> time and the <Code>order</Code> as it looks in
              the API (without account credentials).
            </p>
            <div className="grid gap-4 xl:grid-cols-2">
              <div className="min-w-0">
                <CodeBlock code={webhookRequest} lang="http" title="Request headers" />
              </div>
              <div className="min-w-0">
                <CodeBlock
                  code={pretty({ id: "evt_8f2c1a9b7e6d5c4b3a2f1e0d", type: "order.completed", created: "2026-12-11T10:16:42.000Z", data: { order: completedNumber } })}
                  lang="json"
                  title="Body"
                />
              </div>
            </div>
            <CodeBlock
              code={pretty({
                id: "evt_1b2c3d4e5f60718293a4b5c6",
                type: "order.refunded",
                created: "2026-12-11T10:35:04.000Z",
                data: { order: { ...numberOrder, status: "refunded", refunded: true }, refund_kobo: 125000, reason: "expired" },
              })}
              lang="json"
              title="Example: a number that expired without a code"
            />
          </DocSection>

          <DocSection id="webhook-signatures" title="Verify signatures" level={3}>
            <p>
              Check every request before trusting it. <Code>FlexiHost-Signature</Code> is <Code>v1=</Code> followed by the hex HMAC-SHA256 of{" "}
              <Code>{"<FlexiHost-Timestamp>.<raw body>"}</Code>, keyed with your signing secret. Compare in constant time, and reject timestamps older
              than five minutes to stop replays.
            </p>
            <CodeTabs
              group="lang-server"
              title="Verify a webhook"
              tabs={[
                { label: "Node.js", lang: "javascript", code: verifyNode },
                { label: "Python", lang: "python", code: verifyPython },
                { label: "PHP", lang: "php", code: verifyPhp },
              ]}
            />
            <Callout tone="warn" title="Use the raw body">
              Verify the exact bytes you received. Parsing the JSON and re-serialising it changes spacing and breaks the signature.
            </Callout>
          </DocSection>

          <DocSection id="webhook-retries" title="Retries & ordering" level={3}>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>Answer with any <b>2xx</b> status within <b>10 seconds</b>. Anything else, a timeout or a redirect counts as a failure.</li>
              <li>
                Failed deliveries are retried after 1 minute, 5 minutes, 30 minutes, 2 hours, 6 hours and 12 hours ({MAX_ATTEMPTS} attempts over
                about a day). You can resend any delivery from your Developers page.
              </li>
              <li>
                After {AUTO_DISABLE_AFTER} failed attempts in a row we switch the webhook off and show why on your Developers page. Switch it back on
                once it&apos;s fixed.
              </li>
              <li>
                Events can arrive <b>more than once</b> and <b>out of order</b>. Store the event <Code>id</Code> and skip ones you&apos;ve handled; when
                in doubt, fetch the order for its latest state.
              </li>
              <li>Do slow work after you respond, for example in a queue, so you always answer quickly.</li>
            </ul>
          </DocSection>

          {/* ---------------- More ---------------- */}
          <DocSection id="changelog" title="Changelog">
            <div className="rounded-2xl border border-border p-4">
              <p className="text-sm font-semibold">11 December 2026: v1</p>
              <p className="mt-1 text-sm text-foreground/75">
                First release: API keys, balance, foreign numbers, boosting, accounts, orders, idempotent purchases and signed webhooks.
              </p>
            </div>
          </DocSection>

          <DocSection id="support" title="Support">
            <p>
              Stuck or need a higher rate limit? <Link href="/#contact" className="font-semibold text-brand hover:underline">Send us a message</Link>{" "}
              with your order reference or the <Code>FlexiHost-Delivery</Code> id, and we&apos;ll help.
            </p>
          </DocSection>
        </article>
      </div>
    </div>
  );
}
