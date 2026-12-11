import { jsonError } from "@/lib/api";
import { handleAuthError, requireSessionUser } from "@/lib/current-user";
import { revealSecret, rotateSecret } from "@/lib/webhooks";

/** Reveal the signing secret (for setting up the receiving server). */
export async function GET() {
  try {
    const user = await requireSessionUser();
    const secret = await revealSecret(user._id);
    if (!secret) return jsonError("Set up a webhook first", 404);
    return Response.json({ secret }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return handleAuthError(err);
  }
}

/** Replace the signing secret. Deliveries are signed with the new one from now on. */
export async function POST() {
  try {
    const user = await requireSessionUser();
    const secret = await rotateSecret(user._id);
    if (!secret) return jsonError("Set up a webhook first", 404);
    return Response.json({ secret }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return handleAuthError(err);
  }
}
