// Part of the /activities page (split out of src/routes/activities.tsx).
import { CategoryIcon } from "./category-icon";
import { DateBlock, RelativeChip } from "./date-block";
import { CAT_COLORS, type EventCollection, type EventStats, fmtKip } from "./shared";
import { getEventStatus } from "@/lib/events-data";
import { percent } from "@/lib/money";
import { type ClanEvent } from "@/lib/models";
import { ChevronRight, Clock, MapPin, Trash2, Users } from "lucide-react";

// ── Event Row (timeline list) ───────────────────────────────────────────────
export function EventRow({
  ev,
  stats,
  collection,
  onOpen,
  onDelete,
}: {
  ev: ClanEvent;
  stats: EventStats;
  collection?: EventCollection;
  onOpen: () => void;
  onDelete?: () => void;
}) {
  const past = getEventStatus(ev) === "past";
  const cat = CAT_COLORS[ev.category];
  const pct = collection ? percent(collection.collected, collection.expected) : null;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
      className="group flex cursor-pointer items-center gap-3 rounded-xl border bg-card p-3 shadow-xs transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-4"
    >
      <DateBlock date={ev.date} className={past ? "opacity-70" : ""} />

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
            style={{ background: cat?.bg || "#f0f7f4", color: cat?.text || "#2d6a4f" }}
          >
            <CategoryIcon category={ev.category} className="h-3 w-3" />
            {ev.category}
          </span>
          <RelativeChip date={ev.date} />
        </div>
        <h3 className="truncate text-sm font-bold text-foreground">{ev.title}</h3>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
          {ev.time && (
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {ev.time}
            </span>
          )}
          {ev.location && (
            <span className="flex min-w-0 items-center gap-1">
              <MapPin className="h-3 w-3 shrink-0" />
              <span className="truncate">{ev.location}</span>
            </span>
          )}
          <span className="flex items-center gap-1">
            <Users className="h-3 w-3" />
            {stats.attendees} ຄົນ
          </span>
        </div>
      </div>

      <div className="hidden shrink-0 text-right sm:block">
        {ev.expectedPerMember > 0 && (
          <div className="text-sm font-bold tabular-nums text-foreground">
            {fmtKip(ev.expectedPerMember)} ກີບ
          </div>
        )}
        <div className="text-xs text-muted-foreground">
          {pct != null && collection && collection.expected > 0
            ? `ເກັບໄດ້ ${pct}%`
            : ev.expectedPerMember > 0
              ? "ຕໍ່ຄົນ"
              : ""}
        </div>
      </div>

      {onDelete && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-rose-50 hover:text-rose-600"
          title="ລຶບກິດຈະກຳ"
          aria-label={`ລຶບ ${ev.title}`}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      )}
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/50" />
    </div>
  );
}
