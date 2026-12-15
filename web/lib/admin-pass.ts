import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { OTP_MAX_ATTEMPTS, OTP_RESEND_MS, OTP_TTL_MS, generateOtp, hashOtp } from "@/lib/auth";
import { sendOtpEmail } from "@/lib/email";
import { connectDB } from "@/lib/mongodb";
import { Otp } from "@/models/otp";
import { Setting } from "@/models/setting";

/**
 * Second factor for the admin area. Even a signed-in admin must enter a one-time 5-digit code
 * that we email to their own address. A correct code sets a signed, httpOnly "unlocked" cookie.
 */
export const ADMIN_COOKIE = "flexihost_admin";
const UNLOCK_TTL_S = 60 * 60 * 8; // 8 hours
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

const secret = () => {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET is not set");
  return `${s}:admin-unlock-email`; // distinct from the old passcode-era cookies, which stop working
};

const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("base64url");

function eq(a: string, b: string) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

/** Admin codes live in the same collection as sign-in codes, under a separate key so they never clash. */
const otpKey = (email: string) => `admin:${email}`;

export type SendResult = { ok: true } | { ok: false; error: string; retryAfter?: number };

/** Email a fresh admin code to the admin's own address (rate-limited like sign-in codes). */
export async function sendAdminCode(email: string): Promise<SendResult> {
  await connectDB();
  const key = otpKey(email);
  const existing = await Otp.findOne({ email: key });
  if (existing) {
    const wait = existing.lastSentAt.getTime() + OTP_RESEND_MS - Date.now();
    if (wait > 0) {
      const s = Math.ceil(wait / 1000);
      return { ok: false, retryAfter: s, error: `Please wait ${s}s before requesting a new code` };
    }
  }
  const code = generateOtp();
  await Otp.findOneAndUpdate(
    { email: key },
    { codeHash: hashOtp(key, code), attempts: 0, lastSentAt: new Date(), expiresAt: new Date(Date.now() + OTP_TTL_MS) },
    { upsert: true },
  );
  await sendOtpEmail(email, code, "admin");
  return { ok: true };
}

export type UnlockResult = { ok: true } | { ok: false; error: string; locked?: boolean };

/** Check the emailed code (one-time, 5 tries per code, 15-minute lockout after repeated misses), then issue the unlock cookie. */
export async function attemptUnlock(userId: string, email: string, code: string): Promise<UnlockResult> {
  await connectDB();
  const lockKey = `adminAttempts:${userId}`;
  const row = await Setting.findOne({ key: lockKey }).lean();
  const state = (row?.value as { count: number; until?: number } | undefined) ?? { count: 0 };

  if (state.until && state.until > Date.now()) {
    const mins = Math.ceil((state.until - Date.now()) / 60000);
    return { ok: false, locked: true, error: `Too many attempts. Try again in ${mins} minute${mins === 1 ? "" : "s"}.` };
  }

  const key = otpKey(email);
  const otp = await Otp.findOne({ email: key });
  if (!otp || otp.expiresAt.getTime() < Date.now()) {
    return { ok: false, error: "Code expired. Request a new one." };
  }
  if (otp.attempts >= OTP_MAX_ATTEMPTS) {
    await otp.deleteOne();
    return { ok: false, error: "Too many attempts. Request a new code." };
  }

  if (!eq(otp.codeHash, hashOtp(key, code))) {
    otp.attempts += 1;
    await otp.save();
    const count = (state.until && state.until <= Date.now() ? 0 : state.count) + 1;
    const next = count >= MAX_ATTEMPTS ? { count: 0, until: Date.now() + LOCKOUT_MS } : { count };
    await Setting.updateOne({ key: lockKey }, { $set: { value: next } }, { upsert: true });
    return count >= MAX_ATTEMPTS
      ? { ok: false, locked: true, error: "Too many attempts. Locked for 15 minutes." }
      : { ok: false, error: `Incorrect code. ${MAX_ATTEMPTS - count} attempt${MAX_ATTEMPTS - count === 1 ? "" : "s"} left.` };
  }

  // Single use.
  await otp.deleteOne();
  await Setting.deleteOne({ key: lockKey });
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp: Date.now() + UNLOCK_TTL_S * 1000 })).toString("base64url");
  (await cookies()).set(ADMIN_COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: UNLOCK_TTL_S,
  });
  return { ok: true };
}

/** Is this admin currently unlocked (valid, unexpired cookie for this user)? */
export async function isUnlocked(userId: string) {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!token) return false;
  const [payload, sig] = token.split(".");
  if (!payload || !sig || !eq(sig, sign(payload))) return false;
  try {
    const d = JSON.parse(Buffer.from(payload, "base64url").toString()) as { uid: string; exp: number };
    return d.uid === userId && d.exp > Date.now();
  } catch {
    return false;
  }
}

export async function lockAdmin() {
  (await cookies()).delete(ADMIN_COOKIE);
}
