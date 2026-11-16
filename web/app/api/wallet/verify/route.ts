import { z } from "zod";
import { handleAuthError, requireUser } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { getGateway } from "@/lib/payments";
import { creditTopup, failTopup } from "@/lib/wallet";
import { Transaction } from "@/models/transaction";

const bodySchema = z.object({ reference: z.string().min(5).max(200) });

/** Called when the user returns from checkout; same idempotent credit path as the webhook. */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "Missing reference" }, { status: 400 });
    const { reference } = parsed.data;

    await connectDB();
    const tx = await Transaction.findOne({ reference, userId: user._id, type: "topup" });
    if (!tx) return Response.json({ error: "Transaction not found" }, { status: 404 });
    if (tx.status !== "pending") return Response.json({ status: tx.status });

    const gateway = tx.gateway ? await getGateway(tx.gateway, { anyState: true }) : null;
    if (!gateway) return Response.json({ status: "pending" });

    const result = await gateway.verify(reference);
    if (result.status === "success") {
      await creditTopup(reference, { paidKobo: result.paidKobo, userId: String(user._id) });
      return Response.json({ status: "success" });
    }
    if (result.status === "failed") {
      await failTopup(reference);
      return Response.json({ status: "failed" });
    }
    return Response.json({ status: "pending" });
  } catch (err) {
    return handleAuthError(err);
  }
}
