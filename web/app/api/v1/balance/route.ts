import { apiRoute, json } from "@/lib/api-v1";

/** GET /api/v1/balance */
export const GET = apiRoute(async (_req, { user }) => json({ data: { balance_kobo: user.balance, currency: "NGN" } }));
