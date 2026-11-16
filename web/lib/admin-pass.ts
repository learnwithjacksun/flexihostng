import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { connectDB } from "@/lib/mongodb";
import { Setting } from "@/models/setting";

/**
 * Second factor for the admin area. Even a signed-in admin must enter this passcode.
 * Stored as a salted scrypt hash in the DB; until an admin changes it, the default applies.
 */
export const DEFAULT_ADMIN_PASSCODE = "12345";
export const ADMIN_COOKIE = "flexihost_admin";
const UNLOCK_TTL_S = 60 * 60 * 8; // 8 hours
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

type Stored = { salt: string; hash: string; version: number };

const secret = () => {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET is not set");
  return `${s}:admin-unlock`;
};

const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("base64url");

function eq(a: string, b: string) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

const hashCode = (code: string, salt: string) => scryptSync(code, salt, 32).toString("hex");

async function getStored(): Promise<Stored | null> {
  await connectDB();
  const row = await Setting.findOne({ key: "adminPasscode" }).lean();
  return (row?.value as Stored | undefined) ?? null;
}

export async function passcodeVersion() {
  return (await getStored())?.version ?? 0;
}

/** True while nobody has changed the passcode from the default. */
export async function isDefaultPasscode() {
  return !(await getStored());
}

async function matches(code: string) {
  const stored = await getStored();
  if (!stored) return eq(code, DEFAULT_ADMIN_PASSCODE);
  return eq(hashCode(code, stored.salt), stored.hash);
}

export async function setPasscode(next: string) {
  const salt = randomBytes(16).toString("hex");
  const version = ((await getStored())?.version ?? 0) + 1; // bumping it signs out every other unlocked session
  await Setting.updateOne(
    { key: "adminPasscode" },
    { $set: { value: { salt, hash: hashCode(next, salt), version } satisfies Stored } },
    { upsert: true },
  );
}

export type UnlockResult = { ok: true } | { ok: false; error: string; locked?: boolean };

/** Check a passcode attempt with per-admin brute-force lockout, then issue the unlock cookie. */
export async function attemptUnlock(userId: string, code: string): Promise<UnlockResult> {
  await connectDB();
  const key = `adminAttempts:${userId}`;
  const row = await Setting.findOne({ key }).lean();
  const state = (row?.value as { count: number; until?: number } | undefined) ?? { count: 0 };

  if (state.until && state.until > Date.now()) {
    const mins = Math.ceil((state.until - Date.now()) / 60000);
    return { ok: false, locked: true, error: `Too many attempts. Try again in ${mins} minute${mins === 1 ? "" : "s"}.` };
  }

  if (!(await matches(code))) {
    const count = (state.until && state.until <= Date.now() ? 0 : state.count) + 1;
    const next = count >= MAX_ATTEMPTS ? { count: 0, until: Date.now() + LOCKOUT_MS } : { count };
    await Setting.updateOne({ key }, { $set: { value: next } }, { upsert: true });
    return count >= MAX_ATTEMPTS
      ? { ok: false, locked: true, error: "Too many attempts. Locked for 15 minutes." }
      : { ok: false, error: `Incorrect passcode. ${MAX_ATTEMPTS - count} attempt${MAX_ATTEMPTS - count === 1 ? "" : "s"} left.` };
  }

  await Setting.deleteOne({ key });
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, v: await passcodeVersion(), exp: Date.now() + UNLOCK_TTL_S * 1000 }),
  ).toString("base64url");
  (await cookies()).set(ADMIN_COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: UNLOCK_TTL_S,
  });
  return { ok: true };
}

/** Is this admin currently unlocked (valid cookie, same user, current passcode version)? */
export async function isUnlocked(userId: string) {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!token) return false;
  const [payload, sig] = token.split(".");
  if (!payload || !sig || !eq(sig, sign(payload))) return false;
  try {
    const d = JSON.parse(Buffer.from(payload, "base64url").toString()) as { uid: string; v: number; exp: number };
    return d.uid === userId && d.exp > Date.now() && d.v === (await passcodeVersion());
  } catch {
    return false;
  }
}

export async function lockAdmin() {
  (await cookies()).delete(ADMIN_COOKIE);
}

export async function verifyCurrentPasscode(code: string) {
  return matches(code);
}
