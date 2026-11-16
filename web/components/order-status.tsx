const styles: Record<string, string> = {
  completed: "bg-green-500/15 text-green-600",
  active: "bg-sky-500/15 text-sky-600",
  processing: "bg-sky-500/15 text-sky-600",
  review: "bg-amber-500/15 text-amber-600",
  failed: "bg-red-500/15 text-red-500",
  refunded: "bg-zinc-500/15 text-zinc-500",
};

const labels: Record<string, string> = {
  review: "under review",
  active: "in progress",
};

export default function OrderStatus({ status }: { status: string }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${styles[status] ?? styles.processing}`}>
      {labels[status] ?? status}
    </span>
  );
}
