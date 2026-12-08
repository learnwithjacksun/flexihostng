# Flexihost Telegram bot (`bot/`)

## Context
Users should be able to buy accounts, boosting and virtual numbers, and manage their wallet, from Telegram, using the same account and money as the website. `bot/` is empty. It will be a **Node.js** app on **Render's free plan**, kept awake by a **Google Apps Script** timer, and it talks only to the `web/` API. `web/` stays the only code that touches the database, prices, charges and refunds.

```
Telegram --webhook--> bot/ (Render free Web Service) --> web/ API --> MongoDB / providers / gateways
Apps Script --ping every 5 min--> bot/health
```

## Free plan: will it work?
Yes, with these conditions:
- Free covers **web services only** (no background workers), so the bot runs a small HTTP server.
- It sleeps after 15 minutes without inbound requests and takes about a minute to wake. The ping prevents that.
- 750 free hours per month **per Render workspace**: enough for one always-awake service, not two. If `web/` is also free on Render, put it elsewhere or pay for one.
- Render may restart free services at any time and this is not guaranteed uptime. Because the bot uses a **webhook**, a message sent while it is asleep wakes it and is delivered late, not lost.
- Upgrading later is only a plan change, no code change.

## 1. User workflow

**Main menu** (`/start`, `/menu`): Buy account · Boost · Get number · Wallet · My orders · Help. Private chats only. Every screen has Back and Menu; `/cancel` drops the current step.

| Flow | Steps |
|---|---|
| Sign in | email → 5-digit code → linked (new emails get an account, as on the web). Bot deletes the code message. Sign out under Help. |
| Get number | popular services or type to search → popular countries or search (flag emoji) → price and stock → Confirm → number + **Check code** / **Cancel & refund** → code is pushed automatically |
| Boost | platform → service (8 per page, or search) → link → quantity (shows min–max) → total and price per 1,000 → Confirm |
| Accounts | category or search → listing → quantity → total → Confirm → credentials sent hidden (spoiler) and forward-protected |
| Wallet | balance · recent transactions · **Top up**: phone (first time only) → amount → gateway → payment link → **I've paid** |
| Orders | paged list → detail with status, number/code, link or credentials |

Low balance at Confirm → "Top up" button. Telegram buttons can't show brand logos, so platforms and services use emoji.

## 2. Changes in `web/`
- `models/user.ts`: `telegramId` (string, unique, sparse).
- `lib/current-user.ts`: `getCurrentUser()` also accepts `x-bot-key` (compared with `safeEqual` from `lib/auth.ts` against `BOT_API_SECRET`) plus `x-telegram-id`. All existing `requireUser()` routes then work for the bot unchanged. Suspended users stay blocked. Bot sign-in never reaches admin: `requireAdminRole` requires a cookie session.
- Move OTP checking out of `app/api/auth/verify-otp/route.ts` into `lib/otp.ts`, used by both web sign-in and the new link route.
- New, all requiring the bot key:
  - `POST /api/bot/link` (email, code, telegramId), `POST /api/bot/unlink`
  - `GET /api/bot/notifications`: recent number orders of linked users not yet notified; runs `syncOrder()` (`lib/order-sync.ts`) on active ones and returns those with a code or refund
  - `POST /api/bot/notifications/ack`: marks them sent
- `app/api/numbers/options`: add `iso` per country via `isoFor()` (`lib/countries.ts`).
- `.env.example`: `BOT_API_SECRET`.

Reused as is: `/api/auth/request-otp`, `/api/auth/me`, the catalog and price routes, `/api/orders/*` (incl. `[id]/cancel`), `/api/transactions`, `/api/wallet/topup`, `/api/wallet/verify`, `/api/user/phone`. No change to charge or refund logic.

## 3. `bot/` project (Node.js 22+, TypeScript, grammY, npm)

```
bot/
  src/index.ts        start: webhook mode if a public URL exists, else polling
  src/server.ts       node:http — GET /health, POST /telegram
  src/config.ts       validated env
  src/api.ts          typed web client (bot headers, timeouts)
  src/session.ts      in-memory step state, per-user lock, seen update ids
  src/ui.ts           keyboards, paging, money/flag formatting
  src/flows/          auth, numbers, boost, accounts, wallet, orders
  src/notifier.ts     checks for SMS codes every ~15s
  keep-alive.gs       Google Apps Script to paste into script.google.com
  .env.example  package.json  tsconfig.json  README.md  PLAN.md
```

- Scripts: `npm run dev` (watch, polling), `npm run build` (tsc), `npm start` (`node dist/index.js`).
- On Render it reads `PORT` and `RENDER_EXTERNAL_URL` (both set by Render) and registers the webhook itself at startup.
- `/telegram` rejects requests without Telegram's secret header (`WEBHOOK_SECRET`). `/health` returns `ok` and no data.

`keep-alive.gs`:
```js
const URL = "https://YOUR-BOT.onrender.com/health";
function ping() {
  UrlFetchApp.fetch(URL, { muteHttpExceptions: true });
}
```

## 4. Money safety (bot side)
- The webhook replies to Telegram **at once** and processes afterwards, so a slow purchase is never re-sent by Telegram. Repeated update ids are ignored.
- Confirm buttons are single-use, with one purchase at a time per user.
- The price is re-checked at Confirm; if it changed, the user is asked again.
- A purchase request is **never retried**. On timeout: "check My orders before trying again".
- A restart forgets unfinished steps (an old button says "start again"); it never completes a purchase on its own.
- Long ids stay in the session (Telegram button data is limited to 64 bytes).

## 5. Build order
1. Save this plan to `bot/PLAN.md`; web auth changes; bot skeleton, server, sign-in, balance, orders
2. Virtual numbers + automatic code messages
3. Boosting and accounts
4. Top-ups, `keep-alive.gs`, README with deploy steps

## 6. Verification
- `tsc --noEmit` in `web/` and `bot/`; website sign-in still works after the OTP move.
- Bot API rejects a missing or wrong key, and the key cannot reach admin routes.
- `/health` answers; `/telegram` rejects a wrong secret.
- With the test bot and local web: each flow end to end, including low balance, double-tap Confirm, cancel/refund, and a restart mid-flow.
- Real purchases cost real money at the providers, so you choose when to run those.

## 7. What I need from you (step by step)

**A. Two bots**
1. In Telegram, open `@BotFather` (blue tick) and send `/newbot`.
2. Enter a name, e.g. `Flexihost`, then a username ending in `bot`.
3. Copy the token and keep it private.
4. Repeat for a test bot. Use the test token on your computer only (running locally with the live token would disconnect the live bot).

**B. Two secrets**: run this twice and keep both outputs:
`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

**C. Env files (never paste these in chat)**
- `web/.env.local`: `BOT_API_SECRET=<secret 1>`
- `bot/.env` (copy from `bot/.env.example`):
  ```
  TELEGRAM_BOT_TOKEN=<test bot token>
  BOT_API_SECRET=<secret 1>
  WEBHOOK_SECRET=<secret 2>
  WEB_API_URL=http://localhost:3000
  SUPPORT_URL=<your support link>
  ```

**D. Website ready to sell**: providers active and funded, a payment gateway enabled, and a small balance on your test account.

**E. Going live (after local testing)**
1. Deploy `web/` to a public HTTPS address with `BOT_API_SECRET` and `APP_URL` set. Tell me which host.
2. Push the repository to GitHub.
3. render.com → New → **Web Service** → connect the repo → Root Directory `bot` → Runtime Node → Build `npm install --include=dev && npm run build` → Start `npm start` → Instance type **Free** → Health check path `/health`.
4. Add env vars: the **live** token, `BOT_API_SECRET`, `WEBHOOK_SECRET`, `WEB_API_URL=https://your-domain`, `SUPPORT_URL`.
5. Open `https://<your-bot>.onrender.com/health` and check it says `ok`.
6. script.google.com → New project → paste `bot/keep-alive.gs` → put your Render URL in → Save → Run `ping` once and approve the permission.
7. In the left bar: Triggers (clock) → Add Trigger → function `ping` → Time-driven → Minutes timer → **Every 5 minutes** → Save.
8. Set `NEXT_PUBLIC_TELEGRAM_BOT_URL=https://t.me/<bot username>` on the website host and redeploy.

I can build all the code without these. A–C are needed to run it.
