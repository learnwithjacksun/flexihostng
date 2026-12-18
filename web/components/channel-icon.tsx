import { HugeiconsIcon } from "@hugeicons/react";
import {
  Call02Icon,
  Facebook01Icon,
  Globe02Icon,
  InstagramIcon,
  Mail01Icon,
  NewTwitterIcon,
  TelegramIcon,
  TiktokIcon,
  WhatsappIcon,
} from "@hugeicons/core-free-icons";
import type { ChannelType } from "@/lib/channels";

/** Icon and colour classes for each channel type. `tint` is for a soft square badge. */
export const CHANNEL_STYLE: Record<ChannelType, { icon: typeof WhatsappIcon; color: string; tint: string }> = {
  whatsapp: { icon: WhatsappIcon, color: "text-green-500", tint: "text-green-500 bg-green-500/10" },
  telegram: { icon: TelegramIcon, color: "text-sky-500", tint: "text-sky-500 bg-sky-500/10" },
  email: { icon: Mail01Icon, color: "text-brand", tint: "text-brand bg-brand/10" },
  phone: { icon: Call02Icon, color: "text-emerald-600", tint: "text-emerald-600 bg-emerald-600/10" },
  instagram: { icon: InstagramIcon, color: "text-pink-500", tint: "text-pink-500 bg-pink-500/10" },
  x: { icon: NewTwitterIcon, color: "text-foreground", tint: "text-foreground bg-foreground/10" },
  facebook: { icon: Facebook01Icon, color: "text-blue-600", tint: "text-blue-600 bg-blue-600/10" },
  tiktok: { icon: TiktokIcon, color: "text-foreground", tint: "text-foreground bg-foreground/10" },
  website: { icon: Globe02Icon, color: "text-brand", tint: "text-brand bg-brand/10" },
};

export default function ChannelIcon({ type, size = 20, className = "" }: { type: ChannelType; size?: number; className?: string }) {
  const s = CHANNEL_STYLE[type];
  return <HugeiconsIcon icon={s.icon} size={size} className={`${s.color} ${className}`} />;
}
