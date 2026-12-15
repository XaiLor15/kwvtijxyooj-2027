// "20 / 11/2026" tile used next to announcements and events.
import { parseDay } from "@/lib/dates";
import { cn } from "@/lib/utils";

export function DateTile({ date, className }: { date: string; className?: string }) {
  const d = parseDay(date);
  return (
    <div
      className={cn(
        "flex w-[4.5rem] shrink-0 flex-col items-center justify-center rounded-md border bg-muted/50 py-2 text-center",
        className,
      )}
    >
      <span className="text-2xl font-bold leading-none text-primary tabular-nums">
        {d ? d.getDate() : "?"}
      </span>
      <span className="mt-1.5 text-xs text-muted-foreground tabular-nums">
        {d ? `${d.getMonth() + 1}/${d.getFullYear()}` : "—"}
      </span>
    </div>
  );
}
