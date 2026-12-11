import Link from "next/link";
import CodeTabs from "@/components/docs/code-tabs";
import { apiBase, pretty } from "@/lib/docs-samples";
import GetStartedButton from "./get-started-button";
import Reveal from "./reveal";
import { Checklist, Container, Eyebrow } from "./section";

export default function DeveloperApi() {
  const base = apiBase();
  const request = `curl -X POST ${base}/orders/numbers \\
  -H "Authorization: Bearer $FLEXIHOST_API_KEY" \\  # [!code highlight]
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: order-1001" \\
  -d '{"service":"wa","country":"187"}'`;
  const response = pretty({
    data: {
      id: "6759a2c1f4e8b2a1c3d4e5f6",
      reference: "NMJ2K8F4A1B2C3",
      kind: "numbers",
      status: "active",
      price_kobo: 125000,
      currency: "NGN",
      number: { phone: "+14155550132", code: null, expires_at: "2026-12-11T10:35:00.000Z" },
    },
  });
  const webhook = `{
  "id": "evt_8f2c1a9b7e6d5c4b3a2f1e0d",
  "type": "order.completed", // [!code highlight]
  "created": "2026-12-11T10:16:42.000Z",
  "data": {
    "order": {
      "reference": "NMJ2K8F4A1B2C3",
      "status": "completed",
      "number": { "phone": "+14155550132", "code": "482913" } // [!code highlight]
    }
  }
}`;

  return (
    <section id="developers" className="scroll-mt-20 py-20 sm:py-28">
      <Container className="grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-16">
        <Reveal className="min-w-0">
          <Eyebrow>For developers</Eyebrow>
          <h2 className="mt-4 text-3xl font-bold tracking-tight text-balance sm:text-[44px] sm:leading-[1.1]">
            Build on FlexiHost with our API
          </h2>
          <p className="mt-4 text-muted sm:text-lg">
            Sell numbers, boosts and accounts inside your own app, bot or reseller website. Create an API key in seconds and pay from the wallet you
            already use.
          </p>
          <div className="mt-7">
            <Checklist
              items={[
                "Simple REST API with JSON, and keys you create yourself",
                "Same prices and wallet as the website, no extra fees",
                "Safe retries with idempotency keys, so you're never charged twice",
                "Signed webhooks with automatic retries when orders change",
              ]}
            />
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <GetStartedButton
              className="bg-ink text-ink-foreground hover:opacity-90"
              signedOutLabel="Get your API key"
              signedInLabel="Get your API key"
              signedInHref="/developers"
              goAfterSignIn
            />
            <Link
              href="/docs"
              className="inline-flex items-center rounded-full border border-border px-6 py-3.5 text-sm font-semibold transition hover:bg-surface"
            >
              Read the docs
            </Link>
          </div>
        </Reveal>
        <Reveal delay={0.1} className="min-w-0">
          <CodeTabs
            title="Rent a number"
            tabs={[
              { label: "Request", lang: "bash", code: request },
              { label: "Response", lang: "json", code: response },
              { label: "Webhook", lang: "json", code: webhook },
            ]}
          />
        </Reveal>
      </Container>
    </section>
  );
}
