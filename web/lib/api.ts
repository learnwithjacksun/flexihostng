import { randomBytes } from "node:crypto";

export const jsonError = (error: string, status = 400, code?: string) =>
  Response.json({ error, ...(code ? { code } : {}) }, { status });

/** Short unique order reference (<= 24 chars, safe for provider order_id fields). */
export const newReference = (prefix: string) =>
  `${prefix}${Date.now().toString(36)}${randomBytes(3).toString("hex")}`.toUpperCase();
