import type { RecordItem } from "@/lib/api";

type AvailabilityBadgeProps = {
  employee: RecordItem;
  compact?: boolean;
};

/** A quick operational signal: green means assignable capacity, red means review before assigning. */
export default function AvailabilityBadge({ employee, compact = false }: AvailabilityBadgeProps) {
  const availability = String(employee.availability ?? "Available").toLowerCase();
  const workload = Number(employee.current_workload ?? 0);
  const capacity = Number(employee.max_capacity ?? 40) || 40;
  const utilization = workload / capacity;
  const blocked = availability !== "available" || utilization >= 1;
  const label = blocked ? (availability !== "available" ? "Unavailable" : "Over capacity") : "Available";
  const detail = `${Math.round(utilization * 100)}% utilized · ${Math.max(0, capacity - workload).toFixed(1)}h remaining`;

  return (
    <span
      title={`${label} — ${detail}`}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
        blocked
          ? "border-red-500/40 bg-red-500/10 text-red-300"
          : "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
      }`}
    >
      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${blocked ? "bg-red-400" : "bg-emerald-400"}`} />
      {!compact && <>{label} · {detail}</>}
      {compact && label}
    </span>
  );
}
