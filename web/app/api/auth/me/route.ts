import { getCurrentUser } from "@/lib/current-user";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ user: null });
  return Response.json({
    user: {
      email: user.email,
      phone: user.phone ?? null,
      balance: user.balance ?? 0,
      role: user.role ?? "user",
    },
  });
}
