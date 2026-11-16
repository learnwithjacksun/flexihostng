import { z } from "zod";
import { jsonError, newReference } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { Transaction } from "@/models/transaction";
import { User } from "@/models/user";

const body = z.object({
  /** Naira: positive credits the wallet, negative debits it. */
  amountNaira: z.number().refine((n) => n !== 0, "Amount can't be zero"),
  note: z.string().trim().min(3, "Add a short reason for this adjustment").max(200),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdmin();
    const parsed = body.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid amount");
    await connectDB();
    const { id } = await params;
    const kobo = Math.round(parsed.data.amountNaira * 100);

    // A debit can never take the balance below zero.
    const user = await User.findOneAndUpdate(
      { _id: id, ...(kobo < 0 ? { balance: { $gte: -kobo } } : {}) },
      { $inc: { balance: kobo } },
      { new: true },
    ).catch(() => null);
    if (!user) return jsonError("User not found or insufficient balance");

    await Transaction.create({
      userId: user._id,
      type: kobo > 0 ? "admin_credit" : "admin_debit",
      status: "success",
      amount: Math.abs(kobo),
      reference: `ADJ-${newReference("")}`,
      description: `Admin ${kobo > 0 ? "credit" : "debit"}: ${parsed.data.note}`,
      meta: { adjustedBy: admin.email },
    });
    await logAudit(admin.email, "user.balance_adjust", user.email, { amountKobo: kobo, note: parsed.data.note });
    return Response.json({ ok: true, balance: user.balance });
  } catch (err) {
    return handleAuthError(err);
  }
}
