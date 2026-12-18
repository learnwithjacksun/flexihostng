import { z } from "zod";
import { jsonError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { CHANNEL_INFO, CHANNEL_TYPES, MAX_CHANNELS, botHref, channelHref } from "@/lib/channels";
import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { getSiteLinksForAdmin, setSiteLinks } from "@/lib/site-links";

/** Support channels and bot links shown on the website and in both bots. */
export async function GET() {
  try {
    await requireAdmin();
    return Response.json(await getSiteLinksForAdmin());
  } catch (err) {
    return handleAuthError(err);
  }
}

const channel = z.object({
  id: z.string().trim().min(1).max(40),
  type: z.enum(CHANNEL_TYPES),
  label: z.string().trim().min(1, "Every channel needs a label").max(40, "Labels are at most 40 characters"),
  value: z.string().trim().max(200, "Links are at most 200 characters"),
  note: z.string().trim().max(80, "Notes are at most 80 characters"),
  enabled: z.boolean(),
});

const schema = z.object({
  channels: z.array(channel).max(MAX_CHANNELS, `At most ${MAX_CHANNELS} channels`),
  bots: z.object({ telegram: z.string().trim().max(200), whatsapp: z.string().trim().max(200) }),
});

export async function PATCH(request: Request) {
  try {
    const admin = await requireAdmin();
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid support channels");
    const v = parsed.data;

    for (const c of v.channels) {
      if (c.enabled && !channelHref(c.type, c.value)) {
        return jsonError(`"${c.label}" isn't a valid ${CHANNEL_INFO[c.type].name} ${c.type === "email" ? "address" : "link or number"}. Fix it or turn it off.`);
      }
    }
    if (new Set(v.channels.map((c) => c.id)).size !== v.channels.length) return jsonError("Duplicate channel ids");
    for (const [name, url] of [["Telegram bot", v.bots.telegram], ["WhatsApp bot", v.bots.whatsapp]] as const) {
      if (url && !botHref(url)) return jsonError(`The ${name} link must start with https://`);
    }

    await setSiteLinks(v);
    await logAudit(admin.email, "settings.links", undefined, v);
    return Response.json(await getSiteLinksForAdmin());
  } catch (err) {
    return handleAuthError(err);
  }
}
