import { connection } from "next/server";
import { jsonError } from "@/lib/api";
import { getNumberOptions } from "@/lib/numbers-catalog";
import { OrderError } from "@/lib/orders/errors";
import { ProviderError } from "@/lib/providers/types";

/** Services and countries for the numbers page (cached briefly in memory). */
export async function GET() {
  // Always at request time: never call the provider while building.
  await connection();
  try {
    return Response.json(await getNumberOptions());
  } catch (err) {
    if (err instanceof OrderError) return err.toResponse();
    console.error("[numbers/options]", err);
    return jsonError(err instanceof ProviderError ? err.message : "Could not load options", 502);
  }
}
