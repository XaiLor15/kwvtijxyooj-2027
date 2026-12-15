// Part of the /leadership page (split out of src/routes/leadership.tsx).
import { type LucideIcon } from "lucide-react";

export function StatCard({
  label,
  value,
  desc,
  Icon,
}: {
  label: string;
  value: string;
  desc?: string;
  Icon: LucideIcon;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-xl border bg-card p-4 shadow-sm">
      <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-lg bg-primary/10">
        <Icon className="h-5 w-5 text-primary" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-2xl font-bold leading-none text-foreground tabular-nums">{value}</div>
        <div className="mt-1 text-xs font-medium text-muted-foreground">{label}</div>
        {desc && <div className="mt-0.5 text-[11px] text-muted-foreground/80">{desc}</div>}
      </div>
    </div>
  );
}
