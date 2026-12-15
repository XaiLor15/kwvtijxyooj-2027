// Part of the /elders page (split out of src/routes/elders.tsx).
import { Elder } from "./shared";
import { StatusBadge } from "./status-badge";
import { PersonAvatar } from "@/components/person-avatar";
import { MAX_PLAUSIBLE_AGE } from "@/lib/lineage";
import {
  AlertTriangle,
  Baby,
  Crown,
  Flame,
  GitBranch,
  MapPin,
  Pencil,
  Trash2,
  UsersRound,
} from "lucide-react";

// Card in seniority order (most senior first). The most senior gets a
// labelled highlight instead of an unexplained gold border.
export function ElderRankRow({
  elder,
  rank,
  isTop = false,
  onClick,
  onViewMember,
  onEdit,
  onDelete,
}: {
  elder: Elder;
  rank: number;
  /** The most senior living elder. */
  isTop?: boolean;
  onClick: () => void;
  onViewMember: (id?: number) => void;
  onEdit?: (e: Elder) => void;
  onDelete?: (e: Elder) => void;
}) {
  const isDeceased = elder.status === "deceased";
  const isTopRank = isTop;
  const ageSuspect = !!elder.age && elder.age > MAX_PLAUSIBLE_AGE;
  const linked = !!elder.memberId;
  const place = [elder.village, elder.province].filter((x) => x && x !== "-").join(", ");

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
      className={[
        "group flex flex-col rounded-xl border bg-card p-4 shadow-sm transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isTopRank ? "border-amber-300 ring-1 ring-amber-200" : "",
      ].join(" ")}
    >
      {isTopRank && (
        <span className="mb-3 inline-flex w-fit items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
          <Crown className="h-3 w-3" /> ອາວຸໂສສູງສຸດ
        </span>
      )}
      <div className="flex items-start gap-3">
        <div className="relative">
          <PersonAvatar
            name={elder.name}
            photo={elder.image || elder.photo}
            initials={elder.initials}
            muted={isDeceased}
          />
          {isDeceased && (
            <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border bg-card">
              <Flame className="h-3 w-3 text-slate-500" />
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p
                className={`truncate text-sm font-bold ${isDeceased ? "text-muted-foreground" : "text-foreground"}`}
              >
                <span className="mr-1.5 text-xs font-normal text-muted-foreground">#{rank}</span>
                {elder.name}
              </p>
              {elder.role && (
                <p className="mt-0.5 truncate text-xs font-semibold text-primary">{elder.role}</p>
              )}
            </div>
            <StatusBadge status={elder.status} />
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className={ageSuspect ? "font-medium text-amber-700" : ""}>
              {isDeceased && elder.birthYear
                ? `ເກີດ ${elder.birthYear}${elder.deathYear ? `–${elder.deathYear}` : ""}`
                : elder.age
                  ? `ອາຍຸ ${elder.age} ປີ`
                  : "ບໍ່ມີຂໍ້ມູນອາຍຸ"}
              {ageSuspect && (
                <span
                  className="ml-1 inline-flex items-center gap-0.5"
                  title="ອາຍຸເກີນ 110 ປີ — ກະລຸນາກວດວັນເກີດໃນຂໍ້ມູນສະມາຊິກ"
                >
                  <AlertTriangle className="h-3 w-3" /> ກວດຂໍ້ມູນ
                </span>
              )}
            </span>
            {elder.generation && <span>{elder.generation}</span>}
            {place && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                {place}
              </span>
            )}
          </div>
        </div>
      </div>

      {elder.bio && (
        <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-foreground/80">{elder.bio}</p>
      )}

      <div className="mt-3 flex items-center justify-between gap-3 border-t pt-3">
        {linked ? (
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1" title="ລູກ (ຕາມສາຍພໍ່)">
              <Baby className="h-3.5 w-3.5" />
              <b className="font-semibold text-foreground">{elder.children}</b> ລູກ
            </span>
            <span className="inline-flex items-center gap-1" title="ຫຼານ">
              <UsersRound className="h-3.5 w-3.5" />
              <b className="font-semibold text-foreground">{elder.grandchildren}</b> ຫຼານ
            </span>
            {(elder.descendants ?? 0) > elder.children + elder.grandchildren && (
              <span className="inline-flex items-center gap-1" title="ລູກຫຼານທຸກ Phaj">
                <GitBranch className="h-3.5 w-3.5" />
                <b className="font-semibold text-foreground">{elder.descendants}</b> ທຸກ Phaj
              </span>
            )}
          </div>
        ) : (
          <span className="text-xs text-muted-foreground/80">ຍັງບໍ່ໄດ້ເຊື່ອມກັບຂໍ້ມູນສະມາຊິກ</span>
        )}
        <div className="flex shrink-0 gap-1.5">
          {onEdit && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onEdit(elder);
              }}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              title="ແກ້ໄຂ"
              aria-label={`ແກ້ໄຂ ${elder.name}`}
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          )}
          {linked && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onViewMember(elder.memberId);
              }}
              className="rounded-lg border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
            >
              ສາຍຕະກູນ
            </button>
          )}
          {onDelete && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDelete(elder);
              }}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-rose-600 transition-colors hover:bg-rose-50 hover:text-rose-700"
              title="ລຶບ"
              aria-label={`ລຶບ ${elder.name}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
