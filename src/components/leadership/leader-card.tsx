// Part of the /leadership page (split out of src/routes/leadership.tsx).
import { Leader, statusMeta } from "./shared";
import { Calendar, Pencil, X } from "lucide-react";

export function LeaderCard({
  leader,
  onClick,
  onViewMember,
  onEdit,
  onDelete,
}: {
  leader: Leader;
  onClick: () => void;
  onViewMember: (id?: number) => void;
  onEdit?: (l: Leader) => void;
  onDelete?: (l: Leader) => void;
}) {
  const sm = statusMeta(leader.status);
  return (
    <div
      onClick={onClick}
      className="rounded-xl border bg-card shadow-sm overflow-hidden cursor-pointer hover:-translate-y-1 hover:shadow-md transition-all duration-200 flex flex-col relative"
    >
      <div className="absolute top-3 right-3 z-10 flex gap-1">
        {onEdit && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit(leader);
            }}
            className="h-7 w-7 inline-flex items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors bg-card/60 backdrop-blur"
            aria-label="ແກ້ໄຂ"
            title="ແກ້ໄຂ"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
        )}
        {onDelete && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete(leader);
            }}
            className="h-7 w-7 inline-flex items-center justify-center rounded-md text-rose-600 hover:bg-rose-50 hover:text-rose-700 transition-colors bg-card/60 backdrop-blur"
            aria-label="ລຶບ"
            title="ລຶບຄະນະນຳ"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {/* Top accent strip */}
      <div className="h-1.5 bg-primary/60" />

      <div className="p-5 flex flex-col gap-3 flex-1">
        {/* Avatar + status */}
        <div className="flex items-start justify-between">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center text-primary font-bold text-lg flex-shrink-0 select-none">
            {leader.initials}
          </div>
          <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${sm.cls}`}>
            {sm.label}
          </span>
        </div>

        {/* Name & role */}
        <div>
          <div className="font-bold text-base text-foreground leading-snug">{leader.name}</div>
          <div className="text-sm text-primary font-semibold mt-0.5">{leader.position}</div>
        </div>

        {/* Badges */}
        <div className="flex gap-1.5 flex-wrap">
          <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
            {leader.generation}
          </span>
          <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
            {leader.lineage}
          </span>
        </div>

        {/* Bio */}
        <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">{leader.bio}</p>

        {/* Service */}
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Calendar className="w-3.5 h-3.5 flex-shrink-0" />
          {leader.startYear}
          {leader.endYear ? `–${leader.endYear}` : "–ປັດຈຸບັນ"}
        </div>

        {/* Actions */}
        <div className="flex gap-2 mt-auto pt-1">
          <button
            onClick={onClick}
            className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 transition-colors"
          >
            ເບິ່ງຂໍ້ມູນ
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onViewMember(leader.memberId);
            }}
            disabled={!leader.memberId}
            className="flex-1 py-2 rounded-lg border border-border bg-background text-foreground text-xs font-semibold hover:bg-muted transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            ເບິ່ງສາຍຕະກູນ
          </button>
        </div>
      </div>
    </div>
  );
}
