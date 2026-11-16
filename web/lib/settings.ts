import { connectDB } from "@/lib/mongodb";
import { Setting } from "@/models/setting";

export const DEFAULT_MIN_TOPUP = 500;
export const DEFAULT_MAX_TOPUP = 1_000_000;

export async function getTopupLimits() {
  await connectDB();
  const rows = await Setting.find({ key: { $in: ["minTopupNaira", "maxTopupNaira"] } }).lean();
  const get = (k: string, d: number) => {
    const v = Number(rows.find((r) => r.key === k)?.value);
    return Number.isFinite(v) && v > 0 ? v : d;
  };
  return { min: get("minTopupNaira", DEFAULT_MIN_TOPUP), max: get("maxTopupNaira", DEFAULT_MAX_TOPUP) };
}
