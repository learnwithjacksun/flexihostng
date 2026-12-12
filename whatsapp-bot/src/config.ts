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

function secret(name: string) {
  const v = required(name);
  if (v.length < 32) throw new Error(`${name} must be at least 32 characters`);
  return v;
}

const webUrl = required("WEB_API_URL").replace(/\/+$/, "");
const { protocol, hostname } = new URL(webUrl);
if (protocol !== "https:" && hostname !== "localhost" && hostname !== "127.0.0.1") {
  throw new Error("WEB_API_URL must use https");
}

export const config = {
  botSecret: secret("WHATSAPP_BOT_SECRET"),
  adminKey: secret("ADMIN_KEY"),
  webUrl,
  /** Where the WhatsApp Web login is kept on Render. Empty locally: the login stays in .wwebjs_auth/. */
  sessionMongoUri: process.env.WA_SESSION_MONGODB_URI?.trim() || "",
  /** Set by the Dockerfile. Locally, puppeteer's own Chrome is used. */
  chromePath: process.env.CHROME_PATH?.trim() || undefined,
  supportUrl: process.env.SUPPORT_URL?.trim() || "",
  port: Number(process.env.PORT) || 3002,
};
