// Calendar-style date tile and relative-day chip for events.
import { daysFromToday, LAO_MONTHS, parseDay, relativeDay } from "@/lib/dates";

export function DateBlock({ date, className = "" }: { date: string; className?: string }) {
  const d = parseDay(date);
  return (
    <div
      className={`flex w-14 shrink-0 flex-col items-center justify-center overflow-hidden rounded-lg border bg-card text-center shadow-xs ${className}`}
    >
      <span className="w-full bg-primary py-0.5 text-[10px] font-semibold text-primary-foreground">
        {d ? LAO_MONTHS[d.getMonth()] : "—"}
      </span>
      <span className="py-0.5 text-xl font-bold leading-tight text-foreground tabular-nums">
        {d ? d.getDate() : "?"}
      </span>
      <span className="pb-1 text-[10px] text-muted-foreground tabular-nums">
        {d ? d.getFullYear() : ""}
      </span>
    </div>
  );
}

/** "ອີກ 5 ມື້" (green, soon), "ມື້ນີ້" (strong), "2 ເດືອນກ່ອນ" (muted). */
export function RelativeChip({ date }: { date: string }) {
  const n = daysFromToday(date);
  if (n == null) return null;
  const cls =
    n === 0
      ? "bg-primary text-primary-foreground"
      : n > 0 && n <= 7
        ? "bg-success-subtle text-success"
        : n > 0
          ? "bg-info-subtle text-info"
          : "bg-muted text-muted-foreground";
  return (
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${cls}`}>
      {relativeDay(date)}
    </span>
  );
}
