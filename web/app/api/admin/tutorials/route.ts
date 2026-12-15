import { jsonError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { tutorialView } from "@/lib/tutorial-view";
import { tutorialBody, youtubeId } from "@/lib/tutorials";
import { Tutorial } from "@/models/tutorial";

export async function GET() {
  try {
    await requireAdmin();
    await connectDB();
    const rows = await Tutorial.find().sort({ order: 1, createdAt: 1 });
    return Response.json({ items: rows.map(tutorialView) });
  } catch (err) {
    return handleAuthError(err);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    const parsed = tutorialBody.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid video details");
    await connectDB();
    const last = await Tutorial.findOne({ service: parsed.data.service }).sort({ order: -1 });
    const t = await Tutorial.create({
      ...parsed.data,
      videoId: youtubeId(parsed.data.url)!,
      order: (last?.order ?? -1) + 1,
    });
    await logAudit(admin.email, "tutorial.create", `${t.service}:${t.title}`);
    return Response.json({ item: tutorialView(t) });
  } catch (err) {
    return handleAuthError(err);
  }
}
