import { handleAuthError, requireUser } from "@/lib/current-user";
import { phoneSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const parsed = phoneSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return Response.json(
        { error: parsed.error.issues[0]?.message ?? "Enter a valid phone number" },
        { status: 400 },
      );
    }
    user.phone = parsed.data.phone;
    await user.save();
    return Response.json({ ok: true, phone: user.phone });
  } catch (err) {
    return handleAuthError(err);
  }
}
