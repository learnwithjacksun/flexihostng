import { jsonError } from "@/lib/api";
import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { accountsClient, numbersClient, smmClient } from "@/lib/providers/registry";
import { Provider } from "@/models/provider";

/** Connection test: returns the provider-side balance (and a catalog sample for numbers). */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    await connectDB();
    const { id } = await params;
    const p = await Provider.findById(id).catch(() => null);
    if (!p) return jsonError("Provider not found", 404);

    // The balance is stored as a number too, so the admin page can show it prominently.
    const record = (ok: boolean, message: string, balance?: number, currency?: string | null) =>
      Provider.updateOne(
        { _id: p._id },
        {
          lastTest: {
            ok,
            at: new Date().toISOString(),
            message,
            ...(Number.isFinite(balance) ? { balance, currency: currency ?? null } : {}),
          },
        },
      );

    try {
      if (p.kind === "smm") {
        const b = await smmClient(p).balance();
        await record(true, `Connected. Balance ${b.balance}${b.currency ? ` ${b.currency}` : ""}`, b.balance, b.currency);
        return Response.json({ ok: true, balance: b.balance, currency: b.currency ?? null });
      }
      if (p.kind === "accounts") {
        const b = await accountsClient(p).balance();
        await record(true, `Connected. Balance NGN ${b.balance}`, b.balance, "NGN");
        return Response.json({ ok: true, balance: b.balance, currency: "NGN" });
      }
      const c = numbersClient(p);
      const [b, services, countries] = await Promise.all([c.balance(), c.services(), c.countries()]);
      await record(true, `Connected. Balance NGN ${b.balance}, ${services.length} services, ${countries.length} countries`, b.balance, "NGN");
      return Response.json({
        ok: true,
        balance: b.balance,
        currency: "NGN",
        sample: { services: services.length, countries: countries.length, first: services.slice(0, 3) },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Connection failed";
      await record(false, message);
      return Response.json({ ok: false, error: message });
    }
  } catch (err) {
    return handleAuthError(err);
  }
}
