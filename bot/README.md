# Flexihost Telegram bot

Node.js 22+ bot. It talks only to the website's API; the website owns the database, prices, charges and refunds. Full design in [PLAN.md](PLAN.md).

## Run locally

1. Create a **test** bot with `@BotFather` and copy its token.
2. Generate two secrets (run twice):
   `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
3. In `web/.env.local` add `BOT_API_SECRET=<secret 1>`, then restart the website.
4. Copy `.env.example` to `.env` and fill it in.
5. `npm install`, then `npm run dev`.

Locally the bot uses polling. Never run it locally with the **live** token: it disconnects the live bot until the Render service restarts.

## Deploy on Render (free)

1. Deploy `web/` first, with `BOT_API_SECRET` and `APP_URL` set.
2. Push the repository to GitHub.
3. Render: New → **Web Service** → this repo.
   - Root Directory: `bot`
   - Build: `npm install --include=dev && npm run build`
   - Start: `npm start`
   - Instance type: Free
   - Health check path: `/health`
4. Environment variables: `TELEGRAM_BOT_TOKEN` (live), `BOT_API_SECRET`, `WEBHOOK_SECRET`, `WEB_API_URL` (the exact `https://` address, with no redirect), `SUPPORT_URL`.
5. Open `https://<service>.onrender.com/health`. It should say `ok`.
6. On the website host set `NEXT_PUBLIC_TELEGRAM_BOT_URL=https://t.me/<bot username>` and redeploy.

## Keep it awake

1. script.google.com → New project → paste [keep-alive.gs](keep-alive.gs) → set your Render URL → Save.
2. Run `ping` once and approve the permission.
3. Triggers (clock icon) → Add Trigger → `ping` → Time-driven → Minutes timer → Every 5 minutes.

Free services get 750 hours a month per Render workspace: enough for one always-awake service. Render can restart it at any time; unfinished chat steps are then forgotten, and no purchase is completed automatically.
