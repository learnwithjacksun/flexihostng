import { headers } from "next/headers";
import { safeEqual } from "@/lib/auth";
import { isBotRequest } from "@/lib/bot-auth";
import { runTick } from "@/lib/scheduler";

// A pass syncs ~45 orders (5 at a time, 30 s provider timeout) and sends up to 25 webhooks.
export const maxDuration = 60;

/** Called every ~20 s by the Telegram bot (x-bot-key), or by any cron with `x-cron-key: $CRON_SECRET`. */
export async function POST() {
  const h = await headers();
  const cronSecret = process.env.CRON_SECRET;
  const cronKey = h.get("x-cron-key");
  const byCron = !!cronSecret && cronSecret.length >= 32 && !!cronKey && safeEqual(cronKey, cronSecret);
  if (!byCron && !isBotRequest(h)) return Response.json({ error: "Forbidden" }, { status: 403 });

  try {
    return Response.json({ ok: true, ...(await runTick()) });
  } catch (err) {
    console.error("[tick]", err);
    return Response.json({ ok: false, error: "Tick failed" }, { status: 500 });
  }
}
