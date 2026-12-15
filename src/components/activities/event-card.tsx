// Part of the /activities page (split out of src/routes/activities.tsx).
import { CategoryIcon } from "./category-icon";
import { DateBlock, RelativeChip } from "./date-block";
import { CATEGORY_BAND, CAT_COLORS, type EventCollection, type EventStats, fmtKip } from "./shared";
import { formatLaoDate } from "@/lib/dates";
import { getEventStatus } from "@/lib/events-data";
import { percent } from "@/lib/money";
import { type ClanEvent } from "@/lib/models";
import { Clock, MapPin, Trash2, User, Users } from "lucide-react";

// ── Event Card (grid) ───────────────────────────────────────────────────────
export function EventCard({
  ev,
  stats,
  collection,
  onOpen,
  onDelete,
}: {
  ev: ClanEvent;
  stats: EventStats;
  /** Only passed to people allowed to see finance figures. */
  collection?: EventCollection;
  onOpen: () => void;
  onDelete?: () => void;
}) {
  const past = getEventStatus(ev) === "past";
  const bandClass = CATEGORY_BAND[ev.category] ?? "from-emerald-800 to-emerald-500";
  const cat = CAT_COLORS[ev.category];
  const pct = collection ? percent(collection.collected, collection.expected) : 0;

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
      className={`group relative flex cursor-pointer flex-col overflow-hidden rounded-xl border bg-card shadow-sm transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${past ? "" : "border-primary/30"}`}
    >
      {/* Thin category band */}
      <div className={`h-1.5 bg-gradient-to-r ${bandClass} ${past ? "opacity-50" : ""}`} />

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start gap-3">
          <DateBlock date={ev.date} className={past ? "opacity-70" : ""} />
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex flex-wrap items-center gap-1.5">
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                style={{ background: cat?.bg || "#f0f7f4", color: cat?.text || "#2d6a4f" }}
              >
                <CategoryIcon category={ev.category} className="h-3 w-3" />
                {ev.category}
              </span>
              <RelativeChip date={ev.date} />
            </div>
            <h3 className="line-clamp-2 text-sm font-bold leading-snug text-foreground">
              {ev.title}
            </h3>
          </div>
        </div>

        <dl className="space-y-1 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 shrink-0" />
            <dd className="truncate">
              {formatLaoDate(ev.date)}
              {ev.time ? ` · ${ev.time}` : ""}
            </dd>
          </div>
          {ev.location && (
            <div className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <dd className="truncate">{ev.location}</dd>
            </div>
          )}
          {ev.organizer && (
            <div className="flex items-center gap-1.5">
              <User className="h-3.5 w-3.5 shrink-0" />
              <dd className="truncate">ຜູ້ຈັດ: {ev.organizer}</dd>
            </div>
          )}
        </dl>

        {ev.description && (
          <p className="line-clamp-2 text-xs leading-relaxed text-foreground/80">
            {ev.description}
          </p>
        )}

        <div className="mt-auto space-y-2">
          {collection && collection.expected > 0 ? (
            <div className="space-y-1 rounded-lg bg-muted/50 p-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-muted-foreground">
                  ເກັບເງິນ {collection.paid}/{collection.members} ຄົນ
                </span>
                <span className="font-semibold tabular-nums text-primary">{pct}%</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${Math.min(100, pct)}%` }}
                />
              </div>
              <p className="text-[11px] tabular-nums text-muted-foreground">
                {fmtKip(collection.collected)} / {fmtKip(collection.expected)} ກີບ
              </p>
            </div>
          ) : null}

          <div className="flex items-center justify-between border-t pt-2.5 text-xs">
            <span className="inline-flex items-center gap-1 text-muted-foreground">
              <Users className="h-3.5 w-3.5" />
              {stats.attendees} ຄົນເຂົ້າຮ່ວມ
            </span>
            {ev.expectedPerMember > 0 && (
              <span className="font-semibold text-foreground tabular-nums">
                {fmtKip(ev.expectedPerMember)} ກີບ/ຄົນ
              </span>
            )}
          </div>
        </div>
      </div>

      {onDelete && (
        <button
          className="absolute right-2 top-3 rounded-md p-1.5 text-muted-foreground opacity-0 transition hover:bg-rose-50 hover:text-rose-600 focus:opacity-100 group-hover:opacity-100"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          title="ລຶບກິດຈະກຳ"
          aria-label={`ລຶບ ${ev.title}`}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
