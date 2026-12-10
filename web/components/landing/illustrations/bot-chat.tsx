import { HugeiconsIcon } from "@hugeicons/react";
import { RobotIcon } from "@hugeicons/core-free-icons";

// w-fit: bubbles hug their text (a short "/start" stays short) and long ones still stop at 85%.
const bubble = "w-fit max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-snug shadow-sm";

/** Telegram-style chat with the FlexiHost bot: menu, then a pushed SMS code. */
export default function BotChat() {
  return (
    <div className="w-full max-w-sm overflow-hidden rounded-3xl border border-white/10 bg-[#0f1621] text-white shadow-[0_30px_60px_-20px_rgb(0_0_0/0.6)]" aria-hidden>
      <div className="flex items-center gap-3 border-b border-white/10 bg-[#17212b] px-4 py-3">
        <span className="flex size-9 items-center justify-center rounded-full bg-gradient-to-br from-[#8f00ff] to-[#6e00b3]">
          <HugeiconsIcon icon={RobotIcon} size={18} />
        </span>
        <div>
          <p className="text-sm font-semibold">FlexiHost Bot</p>
          <p className="text-[11px] text-sky-300">bot</p>
        </div>
      </div>

      <div className="space-y-3 bg-[radial-gradient(circle_at_20%_20%,rgb(110_0_179/0.18),transparent_60%)] px-4 py-5">
        <div className={`${bubble} ml-auto rounded-br-md bg-[#2b5278]`}>/start</div>

        <div className={`${bubble} rounded-bl-md bg-[#182533]`}>
          👋 Welcome to <b>FlexiHost</b>! Your balance is <b>₦25,000</b>. What would you like to do?
        </div>
        <div className="grid max-w-[85%] grid-cols-2 gap-1.5 text-[12px] font-medium">
          {["🛒 Buy account", "🚀 Boost", "📱 Get number", "💰 Wallet"].map((b) => (
            <span key={b} className="rounded-lg bg-white/10 px-2 py-1.5 text-center">
              {b}
            </span>
          ))}
        </div>

        <div className={`${bubble} rounded-bl-md bg-[#182533]`}>
          📩 <b>Code received</b> for your WhatsApp number:
          <span className="mt-1 block font-mono text-lg font-bold tracking-[0.2em] text-[#d9b8ff]">482913</span>
        </div>
      </div>
    </div>
  );
}
