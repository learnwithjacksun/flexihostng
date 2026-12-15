import { connection } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { TUTORIAL_SERVICES, type TutorialService } from "@/lib/tutorials";
import { Tutorial } from "@/models/tutorial";

/** Public: enabled tutorial videos, optionally for one service (?service=numbers), in the admin's order. */
export async function GET(request: Request) {
  await connection();
  await connectDB();
  const service = new URL(request.url).searchParams.get("service");
  const filter: Record<string, unknown> = { enabled: true };
  if (service) {
    if (!TUTORIAL_SERVICES.includes(service as TutorialService)) return Response.json({ items: [] });
    filter.service = service;
  }
  const rows = await Tutorial.find(filter).sort({ order: 1, createdAt: 1 }).lean();
  return Response.json({
    items: rows.map((t) => ({ id: String(t._id), service: t.service, title: t.title, videoId: t.videoId })),
  });
}
