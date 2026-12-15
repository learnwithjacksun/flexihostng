import { z } from "zod";
import { jsonError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { handleAuthError, requireAdmin } from "@/lib/current-user";
import { connectDB } from "@/lib/mongodb";
import { tutorialView } from "@/lib/tutorial-view";
import { tutorialBody, youtubeId } from "@/lib/tutorials";
import { Tutorial } from "@/models/tutorial";

type Ctx = { params: Promise<{ id: string }> };

const patchBody = tutorialBody
  .partial()
  .extend({ move: z.enum(["up", "down"]).optional() })
  .refine((v) => Object.keys(v).length > 0, "Nothing to update");

export async function PATCH(request: Request, { params }: Ctx) {
  try {
    const admin = await requireAdmin();
    const parsed = patchBody.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid video details");
    await connectDB();
    const { id } = await params;
    const { move, ...fields } = parsed.data;

    let t = await Tutorial.findById(id).catch(() => null);
    if (!t) return jsonError("Video not found", 404);

    const update: Record<string, unknown> = { ...fields };
    if (fields.url) update.videoId = youtubeId(fields.url);

    // Changing the service puts the video at the end of that service's list.
    if (fields.service && fields.service !== t.service) {
      const last = await Tutorial.findOne({ service: fields.service }).sort({ order: -1 });
      update.order = (last?.order ?? -1) + 1;
    }
    if (Object.keys(update).length > 0) t = (await Tutorial.findByIdAndUpdate(id, update, { new: true })) ?? t;

    if (move) {
      // Normalise the list to 0..n-1, then swap with the neighbour.
      const list = await Tutorial.find({ service: t.service }).sort({ order: 1, createdAt: 1 });
      const i = list.findIndex((x) => String(x._id) === id);
      const j = move === "up" ? i - 1 : i + 1;
      if (i >= 0 && j >= 0 && j < list.length) [list[i], list[j]] = [list[j], list[i]];
      await Tutorial.bulkWrite(list.map((x, n) => ({ updateOne: { filter: { _id: x._id }, update: { order: n } } })));
      t = (await Tutorial.findById(id)) ?? t;
    }

    await logAudit(admin.email, "tutorial.update", `${t.service}:${t.title}`, { fields: Object.keys(parsed.data) });
    return Response.json({ item: tutorialView(t) });
  } catch (err) {
    return handleAuthError(err);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const admin = await requireAdmin();
    await connectDB();
    const { id } = await params;
    const gone = await Tutorial.findByIdAndDelete(id).catch(() => null);
    if (gone) await logAudit(admin.email, "tutorial.delete", `${gone.service}:${gone.title}`);
    return Response.json({ ok: true });
  } catch (err) {
    return handleAuthError(err);
  }
}
