import { z } from "zod";
import { jsonError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { getSignupBonusKobo, setSignupBonusNaira } from "@/lib/settings";

/** Wallet credit given to every new account, in naira. 0 turns the bonus off. */
export async function GET() {
  try {
    await requireAdmin();
    return Response.json({ amountNaira: (await getSignupBonusKobo()) / 100 });
  } catch (err) {
    return handleAuthError(err);
  }
}

const schema = z.object({
  amountNaira: z.number().int("Enter a whole number of naira").min(0, "Can't be negative").max(100_000, "At most ₦100,000"),
});

export async function PATCH(request: Request) {
  try {
    const admin = await requireAdmin();
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid amount");
    await setSignupBonusNaira(parsed.data.amountNaira);
    await logAudit(admin.email, "settings.signup_bonus", undefined, parsed.data);
    return Response.json(parsed.data);
  } catch (err) {
    return handleAuthError(err);
  }
}
