// Member card used in the grid view.
import type { Member } from "@/lib/models";
import { MemberAvatar, StatusBadge } from "./badges";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { MapPin, Pencil } from "lucide-react";

// ── Member Card (Grid) — modern design ───────────────────────────────────────
export const MemberCard = ({
  member,
  onSelect,
  onEdit,
}: {
  member: Member;
  onSelect: (m: Member) => void;
  onEdit?: (m: Member) => void;
}) => {
  const addr =
    member.address || [member.village, member.province].filter((p) => p && p !== "-").join(", ");
  return (
    <Card
      onClick={() => onSelect(member)}
      className="group relative overflow-hidden rounded-2xl border bg-card shadow-sm hover:shadow-lg hover:-translate-y-0.5 hover:border-emerald-300 transition-all cursor-pointer"
    >
      {/* Gradient top accent */}
      <div
        className={`h-12 bg-gradient-to-br ${member.gender === "M" ? "from-emerald-600 to-teal-500" : "from-rose-500 to-pink-400"} opacity-90`}
      />

      <CardContent className="p-4 pt-0 -mt-7 relative">
        {onEdit && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit(member);
            }}
            className="absolute top-2 right-2 z-10 h-7 w-7 inline-flex items-center justify-center rounded-md bg-white/90 backdrop-blur text-muted-foreground shadow-sm hover:bg-white hover:text-foreground transition-colors"
            aria-label="ແກ້ໄຂ"
            title="ແກ້ໄຂ"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
        )}

        {/* Avatar floats on top of header */}
        <div className="flex justify-center mb-2">
          <MemberAvatar member={member} className="h-14 w-14 ring-4 ring-card shadow-md" />
        </div>

        <div className="text-center min-w-0">
          <p
            className={`text-sm font-bold leading-tight truncate ${member.status === "deceased" ? "text-muted-foreground" : "text-foreground"}`}
          >
            {member.name}
          </p>
          {member.role && (
            <p className="text-[11px] text-emerald-600 mt-0.5 truncate font-medium">
              {member.role}
            </p>
          )}
        </div>

        <div className="flex justify-center gap-1.5 mt-2 flex-wrap">
          <Badge
            variant="outline"
            className="text-[10px] px-2 text-emerald-600 border-emerald-200 bg-emerald-50/50"
          >
            Phaj {member.gen}
          </Badge>
          <Badge variant="secondary" className="text-[10px] px-2">
            {member.gender === "M" ? "♂ ຊາຍ" : "♀ ຍິງ"}
            {member.age ? ` · ${member.age}ປີ` : ""}
          </Badge>
          <StatusBadge status={member.status} />
        </div>

        {addr && (
          <div className="mt-3 pt-2.5 border-t border-border/60 flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <MapPin className="h-3 w-3 shrink-0" />
            <span className="truncate">{addr}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
