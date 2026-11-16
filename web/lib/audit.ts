import { connectDB } from "@/lib/mongodb";
import { AuditLog } from "@/models/audit-log";

/** Record an admin action. Never pass secrets in `meta`. Failures never block the action. */
export async function logAudit(adminEmail: string, action: string, target?: string, meta?: Record<string, unknown>) {
  try {
    await connectDB();
    await AuditLog.create({ adminEmail, action, target, meta });
  } catch (err) {
    console.error("[audit] failed to write", err);
  }
}
