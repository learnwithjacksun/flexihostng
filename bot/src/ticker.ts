import { api } from "./api.js";

const EVERY_MS = 20_000;

/**
 * Drive the website's background work: every 20 s ask it to refresh in-flight orders (codes, expiries,
 * boost progress) and send pending developer webhooks. The bot is the one always-on process, so it is
 * the scheduler. Ticks never overlap (each schedules the next when it finishes).
 */
export function startTicker() {
  let failing = false;

  async function tick() {
    try {
      await api("/api/internal/tick", { body: {}, timeoutMs: 60_000 });
      if (failing) console.log("[ticker] recovered");
      failing = false;
    } catch (err) {
      if (!failing) console.error("[ticker]", (err as Error).message); // log once per outage
      failing = true;
    } finally {
      setTimeout(tick, EVERY_MS).unref();
    }
  }
  setTimeout(tick, 8000).unref();
}
