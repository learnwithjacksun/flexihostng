# WhatsApp bot (whatsapp-bot/) for hosts that only look for a Dockerfile at the repo root, such as Orizon.
# Orizon: Root Directory = repo root (leave it empty), no build or start command.
# Render keeps using whatsapp-bot/Dockerfile (Root Directory "whatsapp-bot"). Keep the two in step.
FROM node:22-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends chromium fonts-liberation fonts-noto-color-emoji ca-certificates \
  && rm -rf /var/lib/apt/lists/*

# Use Debian's Chromium, not a second copy downloaded by puppeteer.
ENV PUPPETEER_SKIP_DOWNLOAD=true \
    CHROME_PATH=/usr/bin/chromium \
    NODE_ENV=production

WORKDIR /app
COPY whatsapp-bot/package.json whatsapp-bot/package-lock.json ./
RUN npm ci --include=dev
COPY whatsapp-bot/tsconfig.json ./
COPY whatsapp-bot/src ./src
RUN npm run build && npm prune --omit=dev

# Keep Node's own memory small: Chromium needs most of the memory.
CMD ["node", "--max-old-space-size=128", "dist/index.js"]
