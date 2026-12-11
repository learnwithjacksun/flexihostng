# Flexihost

SMM boosting, virtual numbers and social media accounts for creators and social media managers.
Next.js 16, MongoDB (Mongoose), TanStack Query, zustand, Tailwind v4.

## Setup

```bash
bun install
cp .env.example .env.local   # then fill in the values
bun run dev
```

Set `ADMIN_EMAILS` to the email(s) that should get the admin role. They get it the next time they sign in.

## How it works

- **Auth:** email + 5-digit OTP (sent with Brevo; in dev with no Brevo key the code prints in the server console). New emails get an account automatically, then a phone-number step.
- **Wallet:** users fund a wallet (Paystack, Korapay or Questpay hosted checkout). Every purchase debits the wallet. Money is stored as integer kobo.
- **Providers:** configured by an admin at `/admin` (API keys are encrypted in the DB):
  - **SMM boosting:** any panel with the standard API v2 (Perfect Panel etc.). Add it, press *Sync services*, tick what to sell, set markup / NGN rate / per-service price overrides.
  - **Virtual numbers:** YoungPG Virtual (`youngpgvirtual.com/stubs/handler_api.php`).
  - **Accounts:** YoungPG Media (`youngpgmedia.com.ng`).

## Payments: setup and testing

Add these to `.env.local`: `APP_URL`, `PAYSTACK_SECRET_KEY`, `KORAPAY_SECRET_KEY`, `QUESTPAY_API_KEY`, `QUESTPAY_BASE_URL`.

Webhook URLs to paste into each dashboard (use a tunnel such as ngrok for local testing):

| Gateway  | URL                                  |
| -------- | ------------------------------------ |
| Paystack | `{APP_URL}/api/webhooks/paystack`    |
| Korapay  | `{APP_URL}/api/webhooks/korapay`     |
| Questpay | `{APP_URL}/api/webhooks/questpay`    |

Notes:
- Webhooks verify the signature over the raw body and are idempotent (a reference credits once).
- After checkout the user returns to `/wallet`, which verifies the reference too, so a late webhook never strands a payment.
- Only gateways with a key set are selectable on the wallet page.
- Test: top up with a test key, replay the webhook and confirm the balance doesn't change twice; send a bad signature and expect HTTP 400.

## Order safety

- Prices are always recomputed on the server; the client price is never trusted.
- Debit first, then call the provider. A definite provider rejection refunds automatically.
- If the provider's outcome is unknown (timeout / 5xx), the order goes to **review** with no auto-refund. An admin checks the provider and refunds from `/admin` → Orders. This matters most for accounts, because the provider's purchase call is not retry-safe.

## Developer API & webhooks

Users create API keys and an optional webhook on `/developers`; the public reference is `/docs`.

- **API:** `/api/v1/*`, `Authorization: Bearer fh_live_…`. Keys are stored as SHA-256 hashes (shown once, max 5 per user). Same prices and wallet as the website. Purchases accept an `Idempotency-Key` header.
- **Code:** purchases go through one service (`lib/orders/purchase.ts`) used by the website, the bot and the API. Errors are `OrderError`s mapped per surface (`lib/api-v1.ts` for the API).
- **Admin:** `/admin/settings` → *Developer API* turns the API off for everyone and sets the per-key rate limit (default 120/min). `/admin/users/{id}` blocks one user's API access or revokes all their keys.
- **Webhooks:** events are queued in `webhookdeliveries` (kept 30 days), signed with HMAC-SHA256 (`FlexiHost-Signature: v1=…` over `<timestamp>.<raw body>`), retried after 1 m, 5 m, 30 m, 2 h, 6 h, 12 h, and an endpoint is switched off after 50 failures in a row. URLs must be public `https://` (private/internal addresses are blocked; `http://localhost` is allowed in development only).

### Background tick (required in production)

`POST /api/internal/tick` refreshes in-flight orders from providers (codes, expiries and refunds, boost progress) and sends due webhooks. Something must call it regularly:

- **The Telegram bot does it every 20 s** (`bot/src/ticker.ts`), using `BOT_API_SECRET`. Redeploy the bot after pulling this change.
- **Backup/alternative:** set `CRON_SECRET` (32+ chars) and have a cron call it every minute:
  `curl -X POST "$APP_URL/api/internal/tick" -H "x-cron-key: $CRON_SECRET"`

Without a tick, orders still update when users open them, but webhooks for events nobody is watching are delayed.
