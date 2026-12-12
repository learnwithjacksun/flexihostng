# Flexihost WhatsApp bot

Node.js 22+ bot built on [whatsapp-web.js](https://github.com/wwebjs/whatsapp-web.js): it runs WhatsApp Web in a headless Chrome, logged in to the bot's number. Like the Telegram bot in `bot/`, it talks only to the website's API; the website owns the database, prices, charges and refunds. Full design in [PLAN.md](PLAN.md).

whatsapp-web.js is unofficial: WhatsApp can ban the number. Use a dedicated number you can afford to lose.

## Run locally

1. Generate two secrets (run twice):
   `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
2. In `web/.env.local` add `WHATSAPP_BOT_SECRET=<secret 1>`, then restart the website.
3. Copy `.env.example` to `.env`: `WHATSAPP_BOT_SECRET=<secret 1>`, `ADMIN_KEY=<secret 2>`, and `CHROME_PATH` set to your Chrome, e.g. `C:\Program Files\Google\Chrome\Application\chrome.exe`. Leave `WA_SESSION_MONGODB_URI` empty.
4. Install without puppeteer's own Chrome download:
   - PowerShell: `$env:PUPPETEER_SKIP_DOWNLOAD="true"; npm install`
   - Git Bash: `PUPPETEER_SKIP_DOWNLOAD=true npm install`
5. `npm run dev`, then open http://localhost:3002/qr (user `admin`, password `ADMIN_KEY`).
6. On the **test** phone: WhatsApp → Linked devices → Link a device → scan. The login is kept in `.wwebjs_auth/`.
7. From another phone, message the test number.

Never link your computer to the **live** number: it would disturb the live bot's session.

## Deploy on Render (free)

The free plan gives 750 hours a month **per workspace**: enough for one always-awake service, and the Telegram bot uses it. Put this service in a **second Render workspace**.

1. Deploy `web/` with `WHATSAPP_BOT_SECRET` set.
2. MongoDB: create a database for the login only (e.g. `flexihost_wa`) and a user with readWrite on **that database only**. Its connection string must name the database, e.g. `mongodb+srv://wa-bot:<password>@<cluster>/flexihost_wa`.
3. Render: New → **Web Service** → this repo.
   - Root Directory: `whatsapp-bot`
   - Runtime: **Docker** (uses the [Dockerfile](Dockerfile))
   - Instance type: Free
   - Health check path: `/health`
4. Environment variables: `WHATSAPP_BOT_SECRET`, `ADMIN_KEY`, `WA_SESSION_MONGODB_URI`, `WEB_API_URL` (the exact `https://` address, with no redirect), `SUPPORT_URL`.
5. Open `https://<service>.onrender.com/qr`, sign in as `admin` with `ADMIN_KEY`, and scan with the bot phone.
6. Wait about a minute: the log says `login saved to MongoDB`. From then on, restarts don't need a new scan.
7. Message the bot number from another phone. It should ask for your email.
8. Optional: on the website host set `NEXT_PUBLIC_WHATSAPP_BOT_URL=https://wa.me/<number>`.

## Keep it awake

1. script.google.com → New project → paste [keep-alive.gs](keep-alive.gs) → set your Render URL → Save.
2. Run `ping` once and approve the permission.
3. Triggers (clock icon) → Add Trigger → `ping` → Time-driven → Minutes timer → Every 5 minutes.

## When something goes wrong

- **`/status`** (same login as `/qr`) shows `starting`, `qr`, `ready` or `disconnected`, and Node's memory use.
- **Asked to scan again:** the phone unlinked the bot (or WhatsApp ended the session). Open `/qr` and scan.
- **Keeps restarting on Render:** most likely out of memory. Chromium needs most of the 512 MB; move to an instance with 1 GB or more.
- **Stopped working after a WhatsApp update:** check the whatsapp-web.js releases, raise the pinned version in `package.json`, test locally, redeploy.
- Render can restart the service at any time. Unfinished chat steps are then forgotten, and no purchase is completed automatically. Users who wrote during the restart get one "I was restarting" reply with the menu.
