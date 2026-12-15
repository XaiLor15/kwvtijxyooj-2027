// Part of the /elders page (split out of src/routes/elders.tsx).
import { Elder } from "./shared";
import { StatusBadge } from "./status-badge";
import { Baby, Flame, Pencil, Trash2, UsersRound } from "lucide-react";

export function ElderCard({
  elder,
  onClick,
  onViewMember,
  onEdit,
  onDelete,
}: {
  elder: Elder;
  onClick: () => void;
  onViewMember: (id?: number) => void;
  onEdit?: (e: Elder) => void;
  onDelete?: (e: Elder) => void;
}) {
  const isDeceased = elder.status === "deceased";

  return (
    <div
      onClick={onClick}
      className={[
        "rounded-xl border bg-card shadow-sm overflow-hidden flex flex-col cursor-pointer relative",
        "hover:-translate-y-1 hover:shadow-md transition-all duration-200",
        isDeceased ? "opacity-85" : "",
      ].join(" ")}
    >
      <div className="absolute top-3 right-3 z-10 flex gap-1">
        {onEdit && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit(elder);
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
              onDelete(elder);
            }}
            className="h-7 w-7 inline-flex items-center justify-center rounded-md text-rose-600 hover:bg-rose-50 hover:text-rose-700 transition-colors bg-card/60 backdrop-blur"
            aria-label="ລຶບ"
            title="ລຶບຜູ້ອາວຸໂສ"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {/* Top accent strip */}
      <div className={isDeceased ? "h-1 bg-slate-300" : "h-1 bg-primary"} />

      <div className="p-5 flex flex-col gap-3 flex-1">
        {/* Avatar row */}
        <div className="flex items-start justify-between">
          <div className="relative">
            <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center text-lg font-bold text-primary">
              {elder.initials}
            </div>
            {isDeceased && (
              <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-slate-100 border border-border flex items-center justify-center">
                <Flame className="w-3 h-3 text-slate-500" />
              </div>
            )}
          </div>
          <StatusBadge status={elder.status} />
        </div>

        {/* Name */}
        <div>
          <div
            className={`font-bold text-sm leading-snug ${isDeceased ? "text-muted-foreground" : "text-foreground"}`}
          >
            {elder.name}
          </div>
          <div className="text-xs text-primary font-semibold mt-1">
            {isDeceased
              ? elder.birthYear
                ? `ເກີດ ${elder.birthYear}`
                : "ລ່ວງລັບແລ້ວ"
              : elder.age
                ? `ອາຍຸ ${elder.age} ປີ (ເກີດ ${elder.birthYear})`
                : "ອາຍຸ —"}
          </div>
        </div>

        {/* Badges */}
        <div className="flex flex-wrap gap-1.5">
          {[elder.generation, elder.lineage, elder.province].map((tag) => (
            <span
              key={tag}
              className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-full"
            >
              {tag}
            </span>
          ))}
        </div>

        {/* Role */}
        <div className="text-xs font-semibold text-foreground">{elder.role}</div>

        {/* Family stats */}
        <div className="flex gap-4">
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Baby className="w-3.5 h-3.5" /> {elder.children} ລູກ
          </div>
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <UsersRound className="w-3.5 h-3.5" /> {elder.grandchildren} ຫຼານ
          </div>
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
              onViewMember(elder.memberId);
            }}
            disabled={!elder.memberId}
            className="flex-1 py-2 rounded-lg border border-border bg-background text-foreground text-xs font-semibold hover:bg-muted transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            ສາຍຕະກູນ
          </button>
        </div>
      </div>
    </div>
  );
}
