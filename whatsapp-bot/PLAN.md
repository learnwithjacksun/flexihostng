# Flexihost WhatsApp bot (`whatsapp-bot/`)

## Context
Flexihost already has a Telegram bot (`bot/`): a Node.js service on Render's free plan that talks only to the `web/` API. With it, users buy accounts, boosting and virtual numbers, and manage their wallet, using the same account and money as the website. You want the same on WhatsApp, using **whatsapp-web.js** (it runs WhatsApp Web in a headless Chromium, logged in to a number you provide), hosted on **Render** like the Telegram bot.

The result:
- a new `whatsapp-bot/` service, with the same flows as the Telegram bot, adapted to WhatsApp's plain-text chats
- small `web/` changes, so a second bot can act for users safely

`web/` stays the only code that touches orders, prices, charges and refunds.

```
WhatsApp user <--> bot number (WhatsApp Web, linked device)
                        |
     whatsapp-bot/ (Render free Web Service, Docker: Node 22 + Chromium)
           |                                  |
        web/ API                   MongoDB: login session only
           |                       (separate database and user)
     MongoDB / providers / gateways
Apps Script --ping every 5 min--> whatsapp-bot /health
```

**Why it is separate from `bot/`:** it needs Chromium, which means a Docker image and 300–500 MB of memory. If WhatsApp logs it out or Chromium crashes, the Telegram bot must stay up.

## Risks you accept by approving
- **Unofficial library.** WhatsApp can ban the number, especially if it messages people who didn't write first. Use a dedicated number you can afford to lose. The bot only ever replies to people who wrote to it, plus code notices for their own orders.
- **Breakage.** When WhatsApp changes WhatsApp Web, the library can stop working until it's updated. The version is pinned exactly and updated on purpose.
- **Memory.** Render free has 512 MB. Chromium with low-memory flags usually fits, but it's tight. If it keeps restarting from lack of memory, it needs an instance with 1 GB or more. That's a settings change, not a code change.
- **Free hours.** 750 free hours a month **per Render workspace** covers one always-awake service, and the Telegram bot uses it. This service goes in a **second (free) Render workspace**.
- **No buttons.** Buttons and lists sent by whatsapp-web.js no longer display on WhatsApp, so menus are numbered text.
- **No hidden credentials.** WhatsApp has no spoiler or forward protection, and the bot can't delete the user's messages (such as the sign-in code). The texts say so.

---

## 1. User workflow

### How chatting works
- Each screen is a message with numbered options. The user replies with a number, or types text where the screen allows searching or input.
- Words that work anywhere (any case): `menu` (or hi/hello) shows the main menu, `0` goes back, `cancel` drops the current step, `help` shows help, `orders` shows My orders.
- Groups, status updates, broadcasts, the bot's own messages, and anything that isn't text are ignored. Media gets one reply: "I can only read text."
- A reply that matches nothing: "Reply with one of the numbers above, or send *menu*."
- WhatsApp formatting: `*bold*`, `_italic_`, and three backticks for monospace (numbers, codes and references, so they're easy to copy).

### Main menu
```
*Flexihost*
you@email.com · Balance: *₦5,000*

1. 🛒 Buy account
2. 🚀 Boost
3. 📱 Get number
4. 💰 Wallet
5. 📦 My orders
6. ❓ Help

Reply with a number. Send *menu* any time.
```

### Flows
| Flow | Steps |
|---|---|
| **Sign in** | Any first message from an unlinked chat → "Send your email" → 5-digit code from email → linked. New emails get an account, as on the web. After linking, it asks the user to delete the code message. |
| **Get number** | 8 popular services (numbered), or type a name to search (up to 9 results) → 8 popular countries, or search → price and stock → **YES** to confirm → number shown, with `1` Check code · `2` Cancel & refund · `0` Menu → the code is sent automatically when it arrives. |
| **Boost** | Platforms with counts (numbered) or type to search → services, 8 per page (`9` next page, `0` previous page) → link → quantity (shows min–max) → total and price per 1,000 → **YES**. |
| **Accounts** | Categories, or search → listings with price and stock, 8 per page (`9` next, `0` previous) → quantity → total → **YES** → credentials as plain text, split under WhatsApp's length limit, with a "keep this private" note. |
| **Wallet** | Balance · `1` Top up · `2` Transactions. Top up: phone (first time only) → type an amount → gateway (numbered) → payment link (clickable) → `1` I've paid. |
| **My orders** | One page of orders, numbered (the number after the last is the next page, `0` the previous) → detail: status, number/code, link, progress, reference; credentials on request (`1` Show login details). |
| **Help** | Commands, shared account, how number refunds work, support link · `1` Sign out. |

- **Low balance** at confirm: "Your balance is too low" · `1` Top up · `0` Menu.
- **Unknown outcome** (timeout, or a 500 error): "Check *My orders* before trying again."
- Shared text such as the help and refund rules matches the Telegram bot's wording.

---

## 2. Changes in `web/`

Each bot gets **its own key**, and a key can only act for users of its own app. A leaked WhatsApp key can't act as a Telegram user, and each key can be revoked alone. The Telegram bot (`bot/`) needs **no code change**.

### `lib/bot-auth.ts` (rewritten, same exports kept)
```ts
export type Channel = "telegram" | "whatsapp";
export const CHANNELS = {
  telegram: { secretEnv: "BOT_API_SECRET",      idHeader: "x-telegram-id", idField: "telegramId", notifiedField: "botNotifiedAt", source: "bot",      idRe: /^\d{1,20}$/ },
  whatsapp: { secretEnv: "WHATSAPP_BOT_SECRET", idHeader: "x-whatsapp-id", idField: "whatsappId", notifiedField: "waNotifiedAt",  source: "whatsapp", idRe: /^\d{5,20}@(c\.us|lid)$/ },
} as const;
export function botChannel(h: Headers): Channel | null  // which key matched (safeEqual, 32+ chars)
export function isBotRequest(h: Headers): boolean       // botChannel(h) !== null (unchanged behaviour for Telegram)
export function botUser(h: Headers): { channel: Channel; field: "telegramId" | "whatsappId"; id: string } | null
```
- `safeEqual` from `lib/auth.ts` is reused.
- `botTelegramId` is removed. Its two callers move to `botUser`.

### Other files
- **`models/user.ts`**: `whatsappId: { type: String, unique: true, sparse: true }`, unset (never null) to unlink, like `telegramId`.
- **`models/order.ts`**:
  - `waNotifiedAt: Date` next to `botNotifiedAt`. Today, when one bot acknowledges a code, it's marked done for everyone, so each app gets its own field.
  - `source` enum gains `"whatsapp"`.
- **`lib/orders/purchase.ts`**: the `source` type gains `"whatsapp"`.
- **`lib/current-user.ts`**: `getCurrentUser()` uses `botUser()` and runs `User.findOne({ [field]: id })`. Suspended users stay blocked. Admin and developer routes still require a browser session (unchanged).
- **`app/api/orders/{numbers,boosting,accounts}/route.ts`**: `source` = `CHANNELS[botChannel(h)].source`, or `"web"`.
- **`app/api/bot/link/route.ts`**:
  - The Telegram key needs `telegramId` (the body is unchanged for `bot/`). The WhatsApp key needs `whatsappId`.
  - It unsets that id from any other user, then sets it on this user.
  - `consumeOtp` (`lib/otp.ts`) is reused unchanged.
- **`app/api/bot/unlink/route.ts`**: unsets `botUser()`'s field.
- **`app/api/bot/notifications/route.ts`**:
  - Filters users by the channel's `idField`, and orders by the channel's `notifiedField`.
  - Each item gets `chatId`. For Telegram, `telegramId` is kept as well, so the running Telegram bot keeps working.
  - `syncOrder()` (`lib/order-sync.ts`) is reused as is.
- **`app/api/bot/notifications/ack/route.ts`**: sets the channel's `notifiedField`.
- **`components/admin/orders-tab.tsx`**: a "WhatsApp" badge for `source === "whatsapp"`; the old "Bot" badge now reads "Telegram".
- **`.env.example`**: `WHATSAPP_BOT_SECRET=` (32+ characters), plus optional `NEXT_PUBLIC_WHATSAPP_BOT_URL=` (a wa.me link, for later use on the site).

The background job (`/api/internal/tick`) stays driven by the Telegram bot. The WhatsApp bot doesn't run a second scheduler. Code notices still work if the Telegram bot is down, because the notifications route syncs orders itself.

**Not in this plan:** linking to the WhatsApp bot from the landing page, and updating the privacy page to say the bot stores the user's WhatsApp id. I can do either afterwards; the privacy wording is yours to approve.

---

## 3. `whatsapp-bot/` project

Node.js 22, TypeScript (strict, NodeNext, same `tsconfig` as `bot/`), npm.

**Dependencies:**
- `whatsapp-web.js` (exact version)
- `mongodb` (to store the login session, through our own `src/session-store.ts`: `wwebjs-mongo` reads the session zip from the wrong folder for this whatsapp-web.js version, so the login would never be saved)
- `qrcode` (renders the login QR code)

**Dev dependencies:** `typescript`, `tsx`, `@types/node`, `@types/qrcode`.

**Scripts:** `npm run dev` (tsx watch), `npm run build` (tsc), `npm start` (`node dist/index.js`).

```
whatsapp-bot/
  Dockerfile  .dockerignore  .gitignore  .env.example
  package.json  tsconfig.json  README.md  PLAN.md  keep-alive.gs
  src/
    index.ts      start the HTTP server, then the client; graceful shutdown
    config.ts     env checks (pattern of bot/src/config.ts)
    server.ts     GET /health; GET /qr and /status (admin login)
    client.ts     whatsapp-web.js client, login storage, events → router
    session-store.ts  RemoteAuth store on MongoDB GridFS
    api.ts        copy of bot/src/api.ts; user id is a string sent as x-whatsapp-id
    format.ts     naira, flag, clip, platformOf (copied from bot/src/ui.ts); bold/mono helpers; numbered lists; paging
    session.ts    per-chat state, per-chat queue, seen message ids (pattern of bot/src/session.ts)
    router.ts     screens, global words, number/text dispatch, error replies
    common.ts     main menu, sign-in prompt, confirm (YES), purchase error handling
    flows/        auth.ts numbers.ts boost.ts accounts.ts wallet.ts orders.ts
    notifier.ts   code/refund notices every ~15s
```

**Reused from `bot/` by copying.** No shared package, because `bot/` deploys from its own folder:
- `api.ts`: the error types and timeouts, never retrying, `redirect: "error"`, and `cached()`.
- `ui.ts`: `naira`, `flag`, `clip`, and the `PLATFORMS` table in `platformOf`.
- The `POPULAR_SERVICES` / `POPULAR_COUNTRIES` lists in `flows/numbers.ts`.
- The flow logic (which API is called, in what order, with which checks), translated from grammY callbacks into screens.

### Screens and routing (`router.ts`)
Telegram uses callback buttons. Here, each screen the bot sends is remembered for that chat:
```ts
type Screen = {
  options: Map<string, () => Promise<unknown>>; // "1" → action
  back?: () => Promise<unknown>;                // what "0" does (default: menu)
  onText?: (text: string) => Promise<unknown>;  // search / email / link / quantity / amount
};
```
- `say(chat, text, screen)` sends the message and stores the screen.
- For each incoming message, in order:
  1. Run the global word (`menu`, `0`, `cancel`, `help`) if it is one.
  2. Otherwise, run the screen option for that number if there is one.
  3. Otherwise, pass the text to `onText` if the screen takes text.
  4. Otherwise, reply with the "Reply with one of the numbers…" hint.
- Screens that take numbers as input (quantity, amount) have no numbered options apart from `0`, so "500" is never confused with an option.
- If a step needs a sign-in and the API returns 401, the bot asks for the email (as `handleError` does in `bot/src/bot.ts`).

### Confirming a purchase (`common.ts`)
- `confirm(chat, text, run)` stores `pending = { run, expires: now + 10 min }` and ends the text with "Reply *YES* to confirm, or anything else to cancel."
- If the next message is `yes` (any case) and the purchase hasn't expired: clear `pending` first, reply "⏳ Processing…", then run it.
- Any other message clears `pending` and is then routed as usual. A late or repeated YES gets "Nothing to confirm. Check *My orders*."
- `purchase()` is ported from `bot/src/common.ts`, including the three error cases: low balance, unknown outcome, and other errors.

### WhatsApp client (`client.ts`)
- **Login storage:**
  - `WA_SESSION_MONGODB_URI` set (Render): `RemoteAuth`, with `MongoSessionStore` (`src/session-store.ts`) and `clientId: "flexihost"`. It saves every 5 minutes (`backupSyncIntervalMs: 300000`); the first save is about a minute after linking.
  - Not set (local): `LocalAuth` in `.wwebjs_auth/` (gitignored).
- **Puppeteer:**
  - `executablePath` from `CHROME_PATH` (the Docker image sets it; locally, set it to your installed Chrome).
  - Headless, with flags `--no-sandbox --disable-setuid-sandbox --disable-dev-shm-usage --disable-gpu --no-zygote --disable-extensions`.
- **Events:**
  - `qr`: keep the latest code for `/qr`, and log "scan at /qr".
  - `ready`: log "connected", start the notifier, run the catch-up below.
  - `remote_session_saved`: log once.
  - `auth_failure` / `disconnected`: log the reason. On logout the library deletes the stored login itself and shows a new QR code, so the bot keeps running. On any other disconnect, `process.exit(1)` so Render restarts it.
  - `message`: apply the filter below, then `enqueue(chatId, …)` → router.
- **Message filter:**
  - Ignore `fromMe`, anything that isn't from `@c.us` or `@lid`, group chats, `status@broadcast`, and repeated message ids.
  - Ignore messages older than 2 minutes on arrival (history being replayed).
- **Before each reply:** `sendSeen` and a short typing pause (~1 s), so the number behaves like a person.
- **Catch-up after a restart:** on `ready`, it looks for private chats with unread messages from the last 30 minutes. Each gets one reply: "Sorry, I was restarting. Here's the menu." (or the sign-in prompt). Steps in progress were lost, so nothing old is acted on.

### HTTP server (`server.ts`, `node:http`)
- `GET /health` and `/`: always `ok`, with no data. It doesn't report WhatsApp's state, so Render doesn't restart-loop while waiting for a QR scan.
- `GET /qr` (HTTP Basic login, user `admin`, password `ADMIN_KEY`, compared with `timingSafeEqual`):
  - Shows the QR code as an SVG page that refreshes every 20 s while the bot waits to be linked.
  - Once linked, it shows "Already linked".
- `GET /status` (same login): `starting | qr | ready | disconnected`, plus memory use.
- Everything else returns 404.

### Notifier (`notifier.ts`, ported from `bot/src/notifier.ts`)
- Every 15 s it calls `GET /api/bot/notifications`. Because of the WhatsApp key, it gets this app's users and `waNotifiedAt`.
- It sends each notice to `chatId`:
  - **Code received:** title, number and code in monospace, then "Send *orders* to see your orders." (`orders` works on any screen, like `menu`).
  - **Refund:** "↩️ No code arrived for … You've been refunded."
- It acknowledges the ones sent, sends at most one message a second, and logs once per outage.
- A failed send is retried on the next round.
- Cancelling an order in chat acknowledges it right away, as the Telegram bot does, so there's no duplicate "refunded" notice.

### Sessions (`session.ts`)
- State is kept in memory, keyed by chat id string: `{ seen, screen, pending, email, numberService, boost, accounts, amount }`.
- It is dropped after an hour of no activity.
- `enqueue`, `drain` and `firstSighting` (by message id) follow `bot/src/session.ts`.

### Startup and shutdown (`index.ts`)
- Start the server, then `client.initialize()`.
- On SIGTERM (a redeploy): stop taking messages, wait for queued work (at most 25 s), `client.destroy()`, then exit 0.

### Config (`config.ts`, `.env.example`)
```
WHATSAPP_BOT_SECRET=       # same value as in web/, 32+ chars
ADMIN_KEY=                 # password for /qr and /status, 32+ chars
WA_SESSION_MONGODB_URI=    # Render only; empty locally (login kept in .wwebjs_auth/)
WEB_API_URL=http://localhost:3000   # https required unless localhost
SUPPORT_URL=               # optional, shown under Help
```
- `PORT` comes from Render (local default 3002).
- `CHROME_PATH` is set by the Dockerfile.

### Dockerfile
```dockerfile
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
      chromium fonts-liberation fonts-noto-color-emoji ca-certificates \
    && rm -rf /var/lib/apt/lists/*
ENV PUPPETEER_SKIP_DOWNLOAD=true CHROME_PATH=/usr/bin/chromium NODE_ENV=production
WORKDIR /app
COPY package*.json ./
RUN npm ci --include=dev
COPY tsconfig.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev
CMD ["node", "--max-old-space-size=128", "dist/index.js"]
```
`.dockerignore`: `node_modules`, `dist`, `.env*`, `.wwebjs_*`.

---

## 4. Money safety (bot side)
- One message at a time per chat, and repeated message ids are ignored.
- A purchase needs **YES** within 10 minutes, as the very next message. The pending purchase is cleared before it runs, so a second YES does nothing.
- The price and stock are checked again at confirm. If they changed, the user is asked again (the same as Telegram's `quote()`).
- A purchase request is **never retried**. On a timeout or a 500 error: "Check *My orders* before trying again."
- A restart forgets unfinished steps and never completes a purchase on its own.
- `api.ts` keeps `redirect: "error"`, so the key is never sent to another address.

## 5. Build order
1. **`web/` changes** (section 2), then a check that the Telegram bot still signs in, buys, and gets a code notice.
2. **`whatsapp-bot/` skeleton:** config, server, client with login storage, `/qr`, router, session, sign-in, menu, help, sign out, My orders.
3. **Virtual numbers** and the notifier.
4. **Boosting and accounts.**
5. **Wallet:** top-ups and transactions.
6. **Dockerfile, `keep-alive.gs`, README** (local run, deploy, re-linking, troubleshooting), and `PLAN.md` replaced with this plan.

## 6. Verification
- `npx tsc --noEmit` in `web/`, `bot/` and `whatsapp-bot/`, and `npm run lint` in `web/`.
- **Key separation**, with curl against local `web/`:
  - The WhatsApp key with `x-telegram-id` gets 401/403, and the Telegram key with `x-whatsapp-id` gets the same.
  - Neither key reaches admin or developer routes.
  - A wrong key gets 403 on `/api/bot/*`.
- **Telegram regression:** with the test Telegram bot, sign in, buy a cheap number, and check the code notice still arrives (`telegramId` is still in the notification items).
- **WhatsApp, locally**, with the test number linked by QR:
  - each flow end to end
  - a low balance
  - a double YES, a late YES, and a non-YES reply while a purchase waits
  - cancelling a number and getting the refund
  - credentials split across messages
  - a typed search on each list
  - `0`, `menu` and `cancel` at every step
- **Both apps:** a user linked on both gets the code notice on both. The admin orders tab shows the WhatsApp badge.
- **Restart:** stop and start the bot mid-flow. It comes back without a QR scan (RemoteAuth, tested once against the Mongo URI), and the catch-up reply is sent once.
- **Memory:** `docker build`, then `docker run --memory=512m` with the env file, then link and run a flow. `/status` shows the memory used.
- Real purchases cost real money at the providers, so you choose when to run those.

## 7. What I need from you

**A. Numbers**
1. The live bot's SIM, in a phone with WhatsApp or WhatsApp Business. The phone links the bot once and must keep that WhatsApp account. It doesn't need to stay online.
2. A second number for local testing. Linking your computer to the live number would replace or disturb the live bot's session.

**B. Two secrets.** Run this twice and keep both:
`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
- `WHATSAPP_BOT_SECRET`
- `ADMIN_KEY`

**C. MongoDB.** A new database (for example `flexihost_wa`) and a database user with readWrite on **that database only**. Keep its connection string, for Render.

**D. Env files** (never paste these in chat)
- `web/.env.local`: `WHATSAPP_BOT_SECRET=<secret 1>`
- `whatsapp-bot/.env`: as in section 3. Leave `WA_SESSION_MONGODB_URI` empty locally.

**E. Going live** (after local testing)
1. Add `WHATSAPP_BOT_SECRET` on the website host and redeploy `web/`.
2. In Render, create a second workspace (the free hours are per workspace).
3. New → **Web Service** → this repo → Root Directory `whatsapp-bot` → Runtime **Docker** → Instance type Free → Health check path `/health`.
4. Env vars: `WHATSAPP_BOT_SECRET`, `ADMIN_KEY`, `WA_SESSION_MONGODB_URI`, `WEB_API_URL=https://<your domain>`, `SUPPORT_URL`.
5. Open `https://<service>.onrender.com/qr`, sign in as `admin` with `ADMIN_KEY`, and scan with the bot phone: WhatsApp → Linked devices → Link a device.
6. From another phone, message the bot number. It should ask for your email.
7. At script.google.com, create a new project, paste `whatsapp-bot/keep-alive.gs` with the Render URL, Save, run `ping` once, and add a trigger every 5 minutes.
8. Optional: set `NEXT_PUBLIC_WHATSAPP_BOT_URL=https://wa.me/<number>` for later use on the site.

I can build all the code without these. A, B and D are needed to run it locally, and C and E to go live.
