import { z } from "zod";
import { jsonError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { CURRENCY_RE, describeRate, effectiveCurrency, getFxSettings, setFxSettings } from "@/lib/fx";
import { connectDB } from "@/lib/mongodb";
import { Provider } from "@/models/provider";

/** Each currency the admin may need to set: USD, any already configured, and every provider's currency. */
async function rows() {
  await connectDB();
  const [settings, providers] = await Promise.all([getFxSettings(), Provider.find({}, { currency: 1, currencyRate: 1, name: 1 }).lean()]);
  const usedBy = new Map<string, string[]>();
  for (const p of providers) {
    const cur = effectiveCurrency(p);
    usedBy.set(cur, [...(usedBy.get(cur) ?? []), p.name]);
  }
  const currencies = [...new Set(["USD", ...Object.keys(settings), ...usedBy.keys()])].filter((c) => c !== "NGN").sort();
  const described = await Promise.all(currencies.map(describeRate));
  return described.map((d) => ({ ...d, providers: usedBy.get(d.currency) ?? [] }));
}

/** Exchange rates for providers that don't price in naira. */
export async function GET() {
  try {
    await requireAdmin();
    return Response.json({ items: await rows() });
  } catch (err) {
    return handleAuthError(err);
  }
}

const schema = z.object({
  rates: z
    .record(
      z.string().regex(CURRENCY_RE, "Unknown currency code"),
      z.object({
        mode: z.enum(["manual", "live"]),
        rate: z.number().positive("The rate must be more than 0").max(10_000_000, "That rate is too high").optional(),
      }),
    )
    .refine((r) => Object.values(r).every((v) => v.mode === "live" || v.rate), "A manual rate needs a value"),
});

export async function PATCH(request: Request) {
  try {
    const admin = await requireAdmin();
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid exchange rates");
    // Merge, so saving one currency never drops another.
    await setFxSettings({ ...(await getFxSettings()), ...parsed.data.rates });
    await logAudit(admin.email, "settings.fx_rates", undefined, parsed.data.rates);
    return Response.json({ items: await rows() });
  } catch (err) {
    return handleAuthError(err);
  }
}
