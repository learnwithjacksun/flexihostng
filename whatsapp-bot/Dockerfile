# Node 22 + Debian's Chromium for whatsapp-web.js. Render: Runtime "Docker", Root Directory "whatsapp-bot".
FROM node:22-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends chromium fonts-liberation fonts-noto-color-emoji ca-certificates \
  && rm -rf /var/lib/apt/lists/*

# Use Debian's Chromium, not a second copy downloaded by puppeteer.
ENV PUPPETEER_SKIP_DOWNLOAD=true \
    CHROME_PATH=/usr/bin/chromium \
    NODE_ENV=production

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --include=dev
COPY tsconfig.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

# Keep Node's own memory small: Chromium needs most of the 512 MB.
CMD ["node", "--max-old-space-size=128", "dist/index.js"]
