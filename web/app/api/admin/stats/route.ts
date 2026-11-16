import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { AuditLog } from "@/models/audit-log";
import { Order } from "@/models/order";
import { Transaction } from "@/models/transaction";
import { User } from "@/models/user";

const DAY = 24 * 60 * 60 * 1000;

export async function GET() {
  try {
    await requireAdmin();
    await connectDB();
    const now = Date.now();

    const topupSince = async (ms: number) => {
      const r = await Transaction.aggregate([
        { $match: { type: "topup", status: "success", createdAt: { $gte: new Date(now - ms) } } },
        { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } },
      ]);
      return { total: r[0]?.total ?? 0, count: r[0]?.count ?? 0 };
    };

    const [users, newUsers7d, balances, today, week, month, ordersByStatus, spend, recentTx, recentOrders, activity] =
      await Promise.all([
        User.countDocuments(),
        User.countDocuments({ createdAt: { $gte: new Date(now - 7 * DAY) } }),
        User.aggregate([{ $group: { _id: null, total: { $sum: "$balance" } } }]),
        topupSince(DAY),
        topupSince(7 * DAY),
        topupSince(30 * DAY),
        Order.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
        // Money spent on orders in the last 30 days (excludes refunded orders).
        Order.aggregate([
          { $match: { createdAt: { $gte: new Date(now - 30 * DAY) }, refunded: false, status: { $in: ["active", "completed", "review"] } } },
          { $group: { _id: "$kind", total: { $sum: "$price" }, count: { $sum: 1 } } },
        ]),
        Transaction.find().sort({ createdAt: -1 }).limit(6).lean(),
        Order.find().sort({ createdAt: -1 }).limit(6).lean(),
        AuditLog.find().sort({ createdAt: -1 }).limit(6).lean(),
      ]);

    const emails = new Map(
      (
        await User.find({ _id: { $in: [...recentTx, ...recentOrders].map((x) => x.userId) } })
          .select("email")
          .lean()
      ).map((u) => [String(u._id), u.email]),
    );

    return Response.json({
      users,
      newUsers7d,
      walletLiability: balances[0]?.total ?? 0,
      topups: { today, week, month },
      orders: Object.fromEntries(ordersByStatus.map((o) => [o._id, o.count])),
      sales30d: spend.map((s) => ({ kind: s._id, total: s.total, count: s.count })),
      recentTransactions: recentTx.map((t) => ({
        id: String(t._id),
        type: t.type,
        status: t.status,
        amount: t.amount,
        user: emails.get(String(t.userId)) ?? "?",
        createdAt: t.createdAt,
      })),
      recentOrders: recentOrders.map((o) => ({
        id: String(o._id),
        title: o.title,
        status: o.status,
        price: o.price,
        user: emails.get(String(o.userId)) ?? "?",
        createdAt: o.createdAt,
      })),
      activity: activity.map((a) => ({
        id: String(a._id),
        admin: a.adminEmail,
        action: a.action,
        target: a.target ?? null,
        createdAt: a.createdAt,
      })),
    });
  } catch (err) {
    return handleAuthError(err);
  }
}
