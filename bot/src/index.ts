import { BotError } from "grammy";
import type { Update } from "grammy/types";
import { bot, handleError } from "./bot.js";
import { config } from "./config.js";
import { startNotifier } from "./notifier.js";
import { startServer } from "./server.js";
import { startTicker } from "./ticker.js";
import { drain, enqueue, firstSighting } from "./session.js";

function dispatch(update: Update) {
  if (!firstSighting(update.update_id)) return;
  const userId = update.message?.from.id ?? update.callback_query?.from.id;
  if (!userId) return;
  enqueue(userId, async () => {
    try {
      await bot.handleUpdate(update);
    } catch (err) {
      if (err instanceof BotError) await handleError(err.ctx, err.error);
      else console.error(err);
    }
  });
}

await bot.init();
await bot.api.setMyCommands([
  { command: "menu", description: "Main menu" },
  { command: "cancel", description: "Stop the current step" },
  { command: "refer", description: "Refer friends and earn" },
  { command: "support", description: "Contact support" },
  { command: "help", description: "Help and sign out" },
]);
startNotifier(bot.api);
startTicker();

if (config.publicUrl) {
  const server = startServer(dispatch);
  await bot.api.setWebhook(`${config.publicUrl}/telegram`, {
    secret_token: config.webhookSecret,
    allowed_updates: ["message", "callback_query"],
  });
  console.log(`@${bot.botInfo.username} running (webhook)`);

  // On redeploys, let work in progress finish before exiting.
  process.once("SIGTERM", async () => {
    server.close();
    await Promise.race([drain(), new Promise((r) => setTimeout(r, 25_000))]);
    process.exit(0);
  });
} else {
  await bot.api.deleteWebhook();
  bot.catch((err) => handleError(err.ctx, err.error));
  process.once("SIGINT", () => bot.stop());
  process.once("SIGTERM", () => bot.stop());
  console.log(`@${bot.botInfo.username} running (polling, local development)`);
  await bot.start({ allowed_updates: ["message", "callback_query"] });
}
