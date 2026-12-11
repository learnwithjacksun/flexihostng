import { handleAuthError, requireUser } from "@/lib/current-user";
import { cancelNumberOrder } from "@/lib/orders/manage";

/** Cancel an active number rental that hasn't received a code yet, then refund. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    await cancelNumberOrder(user, id);
    return Response.json({ ok: true });
  } catch (err) {
    return handleAuthError(err);
  }
}
