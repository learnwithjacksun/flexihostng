import { jsonError } from "@/lib/api";
import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { isGatewayId } from "@/lib/payments";
import { getGatewayConfig } from "@/lib/payments/config";

/**
 * Best-effort key check using each gateway's cheap authenticated read endpoint.
 * Questpay has no documented read-only endpoint, so only the key format is checked.
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    const { id } = await params;
    if (!isGatewayId(id)) return jsonError("Unknown payment provider", 404);

    const cfg = await getGatewayConfig(id);
    if (!cfg.secret) return Response.json({ ok: false, message: "No key saved yet" });

    if (id === "questpay") {
      const looksRight = cfg.secret.startsWith("qp_");
      return Response.json({
        ok: looksRight,
        message: looksRight
          ? "Key format looks right. Questpay can't be live-checked; make a small test top-up to confirm."
          : "That doesn't look like a Questpay key (expected it to start with qp_).",
      });
    }

    const url = id === "paystack" ? "https://api.paystack.co/balance" : "https://api.korapay.com/merchant/api/v1/balances";
    try {
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${cfg.secret}` },
        signal: AbortSignal.timeout(15_000),
      });
      if (res.ok) return Response.json({ ok: true, message: "Key accepted by the gateway." });
      if (res.status === 401 || res.status === 403) {
        return Response.json({ ok: false, message: "The gateway rejected this key. Check it and try again." });
      }
      return Response.json({ ok: false, message: `Gateway responded with ${res.status}.` });
    } catch {
      return Response.json({ ok: false, message: "Couldn't reach the gateway." });
    }
  } catch (err) {
    return handleAuthError(err);
  }
}
