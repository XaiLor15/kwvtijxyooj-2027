// Small presentational pieces shared by the members page.
import type { Member } from "@/lib/models";
import { avatarColor, initials } from "./utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Plus, Users } from "lucide-react";

// ── Member Avatar ────────────────────────────────────────────────────────────
export const MemberAvatar = ({
  member,
  className = "h-10 w-10",
}: {
  member: Pick<Member, "id" | "name">;
  className?: string;
}) => (
  <Avatar className={className}>
    <AvatarFallback className={`${avatarColor(member.id)} text-white font-bold text-xs`}>
      {initials(member.name)}
    </AvatarFallback>
  </Avatar>
);

// ── Status Badge ─────────────────────────────────────────────────────────────
export const StatusBadge = ({ status }: { status: Member["status"] }) =>
  status === "alive" ? (
    <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 text-[10px]">ມີຊີວິດ</Badge>
  ) : (
    <Badge className="bg-muted text-muted-foreground hover:bg-muted text-[10px]">ເສຍຊີວິດ</Badge>
  );

// ── Empty State ───────────────────────────────────────────────────────────────
export const EmptyState = ({ onAdd }: { onAdd?: () => void }) => (
  <div className="col-span-full flex flex-col items-center justify-center py-16 text-center">
    <Users className="h-12 w-12 text-muted-foreground/30 mb-4" />
    <p className="text-base font-semibold text-foreground mb-1">ຍັງບໍ່ມີສະມາຊິກ</p>
    <p className="text-sm text-muted-foreground mb-5">ເລີ່ມຕົ້ນໂດຍການເພີ່ມສະມາຊິກຄົນທຳອິດ</p>
    {onAdd && (
      <Button
        size="sm"
        onClick={onAdd}
        className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
      >
        <Plus className="h-4 w-4" /> ເພີ່ມສະມາຊິກຄົນທຳອິດ
      </Button>
    )}
  </div>
);
