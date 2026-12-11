import { headers } from "next/headers";
import { isUnlocked } from "@/lib/admin-pass";
import { getSession } from "@/lib/auth";
import { botTelegramId } from "@/lib/bot-auth";
import { connectDB } from "@/lib/mongodb";
import { OrderError } from "@/lib/orders/errors";
import { User } from "@/models/user";

export const adminEmails = () =>
  (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

/** The signed-in user's DB document (web cookie, or the Telegram bot acting for a linked user), or null. */
export async function getCurrentUser() {
  const session = await getSession();
  const telegramId = session ? null : botTelegramId(await headers());
  if (!session && !telegramId) return null;
  await connectDB();
  const user = session ? await User.findById(session.uid) : await User.findOne({ telegramId });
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
  // Admin needs a browser session: the bot key can never reach admin routes.
  if (user.role !== "admin" || !(await getSession())) throw Response.json({ error: "Forbidden" }, { status: 403 });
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

/** Like requireUser, but only for a browser session (never the bot key). Used by the developer dashboard. */
export async function requireSessionUser() {
  const user = await requireUser();
  if (!(await getSession())) throw Response.json({ error: "Please sign in" }, { status: 401 });
  return user;
}

/** Use in route handlers: turns a thrown Response (401/403) or OrderError into the response. */
export function handleAuthError(err: unknown) {
  if (err instanceof Response) return err;
  if (err instanceof OrderError) return err.toResponse();
  console.error(err);
  return Response.json({ error: "Something went wrong" }, { status: 500 });
}
