import { getSiteLinks } from "@/lib/site-links";

/** Public: the support channels and bot links, for the Telegram and WhatsApp bots. */
export async function GET() {
  const links = await getSiteLinks();
  return Response.json(links, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
}
