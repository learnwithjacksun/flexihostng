import { lockAdmin } from "@/lib/admin-pass";
import { clearSession } from "@/lib/auth";

export async function POST() {
  await clearSession();
  await lockAdmin();
  return Response.json({ ok: true });
}
