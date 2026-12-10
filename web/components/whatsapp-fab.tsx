import { HugeiconsIcon } from "@hugeicons/react";
import { WhatsappIcon } from "@hugeicons/core-free-icons";
import { communityLinks } from "@/lib/site";

/** Floating "chat with us" button. Renders nothing until NEXT_PUBLIC_WHATSAPP_URL is set. */
export default function WhatsAppFab() {
  if (!communityLinks.whatsapp) return null;
  return (
    <a
      href={communityLinks.whatsapp}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      className="group fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-[#25d366] p-3.5 text-white shadow-lg shadow-black/20 transition hover:scale-105 sm:bottom-6 sm:right-6"
    >
      <span className="absolute inset-0 animate-ping rounded-full bg-[#25d366] opacity-25 motion-reduce:hidden" aria-hidden />
      <HugeiconsIcon icon={WhatsappIcon} size={26} className="relative" />
      <span className="relative hidden max-w-0 overflow-hidden whitespace-nowrap text-sm font-semibold transition-all duration-300 group-hover:max-w-40 group-hover:pr-1 sm:inline">
        Chat with us
      </span>
    </a>
  );
}
