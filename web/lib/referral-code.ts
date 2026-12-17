/** Browser-side memory of a referral code from a ?ref= link, kept for 30 days until the visitor signs up. */

const KEY = "flexihost_ref";
const TTL_MS = 30 * 24 * 60 * 60 * 1000;

export const cleanRefCode = (v: string) => v.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);

export function saveRefCode(code: string) {
  const c = cleanRefCode(code);
  if (c.length < 5) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ code: c, at: Date.now() }));
  } catch {}
}

export function readRefCode(): string {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return "";
    const { code, at } = JSON.parse(raw) as { code?: string; at?: number };
    if (!code || !at || Date.now() - at > TTL_MS) {
      localStorage.removeItem(KEY);
      return "";
    }
    return code;
  } catch {
    return "";
  }
}

export function clearRefCode() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}
