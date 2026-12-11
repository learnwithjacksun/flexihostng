import { z } from "zod";
import { jsonError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { getApiSettings, setApiSettings } from "@/lib/settings";

/** Developer API platform settings: global on/off and the per-key rate limit. */
export async function GET() {
  try {
    await requireAdmin();
    return Response.json(await getApiSettings());
  } catch (err) {
    return handleAuthError(err);
  }
}

const schema = z.object({
  enabled: z.boolean(),
  rateLimitPerMin: z.number().int().min(10, "At least 10 requests per minute").max(10_000, "At most 10,000 requests per minute"),
});

export async function PATCH(request: Request) {
  try {
    const admin = await requireAdmin();
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid settings");
    await setApiSettings(parsed.data);
    await logAudit(admin.email, "settings.api", undefined, parsed.data);
    return Response.json(parsed.data);
  } catch (err) {
    return handleAuthError(err);
  }
}
