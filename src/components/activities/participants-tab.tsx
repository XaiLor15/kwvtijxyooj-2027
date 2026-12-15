// Part of the /activities page (split out of src/routes/activities.tsx).
import { MemberCombobox } from "@/components/member-combobox";
import { getMemberById } from "@/lib/members-data";
import { type Member } from "@/lib/models";
import { addParticipant, removeParticipant } from "@/lib/participants-store";
import { usePermissions } from "@/lib/permissions";
import { useNavigate } from "@tanstack/react-router";
import { Trash2, User, Users } from "lucide-react";
import { toast } from "sonner";

// ── Tab: Participants (pull from members) ────────────────────────────────────
export function ParticipantsTab({
  eventId,
  participants,
}: {
  eventId: number;
  participants: number[];
}) {
  const members = participants.map(getMemberById).filter((m): m is Member => m !== null);
  const navigate = useNavigate();
  const canEdit = usePermissions().canEdit("activities");
  return (
    <div className="space-y-3">
      <div className="flex justify-between items-center gap-2">
        <h4 className="font-bold text-foreground">ຜູ້ເຂົ້າຮ່ວມ ({members.length})</h4>
        {canEdit && (
          <MemberCombobox
            excludeIds={participants}
            onSelect={async (id) => {
              if (await addParticipant(eventId, id)) toast.success("ເພີ່ມຜູ້ຮ່ວມແລ້ວ");
            }}
          />
        )}
      </div>
      {members.length === 0 ? (
        <div className="text-center py-10 text-sm text-muted-foreground">
          <Users className="w-10 h-10 mx-auto mb-2 opacity-30" />
          ຍັງບໍ່ມີຜູ້ຮ່ວມ — ກົດ “ເພີ່ມຜູ້ຮ່ວມ” ເພື່ອດຶງຈາກສະມາຊິກຕະກູນ
        </div>
      ) : (
        members.map((m) => (
          <div
            key={m.id}
            className="flex items-center gap-3 p-3 rounded-xl border border-border hover:bg-muted/50 transition"
          >
            <div className="w-9 h-9 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
              <User className="w-4 h-4 text-emerald-700" />
            </div>
            <div className="flex-1 min-w-0">
              <button
                type="button"
                onClick={() => navigate({ to: "/members", search: { member: m.id } })}
                className="font-semibold text-sm text-foreground hover:text-emerald-700 hover:underline text-left break-words"
              >
                {m.name}{" "}
                <span className="text-xs text-muted-foreground font-normal">
                  · {m.village}
                  {m.province && m.province !== "-" ? `, ${m.province}` : ""}
                </span>
              </button>
              <div className="text-xs text-muted-foreground">
                Phaj {m.gen} · {m.branch}
              </div>
            </div>
            {canEdit && (
              <button
                onClick={async () => {
                  if (await removeParticipant(eventId, m.id)) toast.success("ລຶບຜູ້ຮ່ວມແລ້ວ");
                }}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-rose-500 hover:bg-rose-50 transition shrink-0"
                aria-label="ລຶບ"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        ))
      )}
    </div>
  );
}
