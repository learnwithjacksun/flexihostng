// Local files; on Render the variables are already set. The first value found wins.
for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch {}
}

function required(name: string) {
  const v = process.env[name]?.trim();
  if (!v) throw new Error(`${name} is not set (see .env.example)`);
  return v;
}

const webUrl = required("WEB_API_URL").replace(/\/+$/, "");
const { protocol, hostname } = new URL(webUrl);
if (protocol !== "https:" && hostname !== "localhost" && hostname !== "127.0.0.1") {
  throw new Error("WEB_API_URL must use https");
}

const botSecret = required("BOT_API_SECRET");
if (botSecret.length < 32) throw new Error("BOT_API_SECRET must be at least 32 characters");

// Render sets RENDER_EXTERNAL_URL. With a public URL we use a webhook, otherwise long polling.
const publicUrl = (process.env.RENDER_EXTERNAL_URL || process.env.PUBLIC_URL || "").replace(/\/+$/, "");

export const config = {
  token: required("TELEGRAM_BOT_TOKEN"),
  botSecret,
  webUrl,
  publicUrl,
  webhookSecret: publicUrl ? required("WEBHOOK_SECRET") : "",
  supportUrl: process.env.SUPPORT_URL?.trim() || "",
  port: Number(process.env.PORT) || 3001,
};
