import { isUnlocked } from "@/lib/admin-pass";
import { getSession } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import { User } from "@/models/user";

export const adminEmails = () =>
  (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

/** The signed-in user's DB document, or null. */
export async function getCurrentUser() {
  const session = await getSession();
  if (!session) return null;
  await connectDB();
  const user = await User.findById(session.uid);
  // Suspended users are treated as signed out everywhere.
  return user && !user.suspended ? user : null;
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw Response.json({ error: "Please sign in" }, { status: 401 });
  return user;
}

/** Admin role only (no passcode). Used by the unlock endpoints themselves. */
export async function requireAdminRole() {
  const user = await requireUser();
  if (user.role !== "admin") throw Response.json({ error: "Forbidden" }, { status: 403 });
  return user;
}

/** Admin role AND an unlocked admin session (passcode entered). Use for every admin API. */
export async function requireAdmin() {
  const user = await requireAdminRole();
  if (!(await isUnlocked(String(user._id)))) {
    throw Response.json({ error: "Enter your admin passcode to continue", code: "admin_locked" }, { status: 403 });
  }
  return user;
}

/** Use in route handlers: turns a thrown Response (401/403) into the response. */
export function handleAuthError(err: unknown) {
  if (err instanceof Response) return err;
  console.error(err);
  return Response.json({ error: "Something went wrong" }, { status: 500 });
}
