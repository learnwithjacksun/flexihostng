import { handleAuthError, requireUser } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { Transaction } from "@/models/transaction";

const PAGE_SIZE = 20;

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const page = Math.max(1, Number(new URL(request.url).searchParams.get("page")) || 1);

    await connectDB();
    const [items, total] = await Promise.all([
      Transaction.find({ userId: user._id })
        .sort({ createdAt: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      Transaction.countDocuments({ userId: user._id }),
    ]);

    return Response.json({
      items: items.map((t) => ({
        id: String(t._id),
        type: t.type,
        status: t.status,
        amount: t.amount,
        gateway: t.gateway ?? null,
        reference: t.reference,
        description: t.description ?? null,
        createdAt: t.createdAt,
      })),
      page,
      totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    });
  } catch (err) {
    return handleAuthError(err);
  }
}
