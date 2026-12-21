import { getCurrentUser } from "@/lib/current-user";
import { checkLockedBonus, getLockedBonus } from "@/lib/referrals";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ user: null });

  // Only users who signed up with an influencer's code have one, so this rarely queries anything.
  let lockedBonus = await getLockedBonus(user);
  let balance = user.balance ?? 0;
  if (lockedBonus && lockedBonus.progressKobo >= lockedBonus.targetKobo && (await checkLockedBonus(user._id))) {
    // Reached the target but wasn't released yet (e.g. a missed hook): released now.
    balance += lockedBonus.kobo;
    lockedBonus = null;
  }

  return Response.json({
    user: {
      email: user.email,
      phone: user.phone ?? null,
      balance,
      role: user.role ?? "user",
      lockedBonus,
    },
  });
}
