// Part of the /elders page (split out of src/routes/elders.tsx).
import { useState } from "react";
import { ELDER_PALETTE, Elder, GEN_LABEL, deriveInitials } from "./shared";
import { CreatableCombobox } from "@/components/creatable-combobox";
import { ELDER_POSITIONS, SearchableMemberSelect } from "@/components/searchable-member-select";
import { MEMBERS } from "@/lib/members-data";
import { formatAddress } from "@/lib/utils";
import { UserPlus, X } from "lucide-react";
import { toast } from "sonner";

export function AddElderModal({
  onClose,
  onAdd,
}: {
  onClose: () => void;
  onAdd: (e: Elder) => Promise<unknown>;
}) {
  const [memberId, setMemberId] = useState<number | null>(null);
  const member = memberId ? MEMBERS.find((m) => m.id === memberId) : null;
  const [form, setForm] = useState({
    status: "living" as Elder["status"],
    role: "",
    bio: "",
    contributions: "",
    honors: "",
  });
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!member) {
      toast.error("ກະລຸນາເລືອກສະມາຊິກ");
      return;
    }
    if (!form.role.trim()) {
      toast.error("ກະລຸນາປ້ອນບົດບາດ");
      return;
    }
    const birthYear = member.birthdate
      ? new Date(member.birthdate).getFullYear()
      : member.gen === 1
        ? 1900
        : member.gen === 2
          ? 1925
          : 1950;
    const childIds: number[] = member.children || [];
    const grandIds = childIds.flatMap((cid: number) => {
      const c = MEMBERS.find((x) => x.id === cid);
      return c?.children || [];
    });
    const pal = ELDER_PALETTE[Math.floor(Math.random() * ELDER_PALETTE.length)];
    const elder: Elder = {
      id: Date.now(),
      memberId: member.id,
      name: member.name,
      age:
        form.status !== "deceased" && birthYear ? new Date().getFullYear() - birthYear : undefined,
      birthYear,
      deathYear: undefined,
      generation: GEN_LABEL[member.gen] || `Phaj ${member.gen}`,
      lineage: member.branch,
      gender: member.gender === "F" ? "female" : "male",
      status: form.status,
      role: form.role.trim(),
      village: member.village || "-",
      district: member.district || "-",
      province: member.province || "-",
      address:
        member.address ||
        formatAddress({
          village: member.village,
          district: member.district,
          province: member.province,
        }),
      phone: member.phone && member.phone !== "-" ? member.phone : undefined,
      bio: form.bio.trim(),
      contributions: form.contributions
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean),
      honors: form.honors
        .split(",")
        .map((h) => h.trim())
        .filter(Boolean),
      initials: deriveInitials(member.name),
      color: pal.color,
      accentColor: pal.accentColor,
      children: childIds.length,
      grandchildren: grandIds.length,
    };
    if (!(await onAdd(elder))) return; // the store already showed the error
    toast.success("ເພີ່ມຜູ້ອາວຸໂສສຳເລັດ");
    onClose();
  };

  const inputCls =
    "w-full px-3 py-2 rounded-lg border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:bg-muted disabled:cursor-not-allowed";

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-card border border-border rounded-2xl shadow-2xl"
      >
        <div className="flex items-center justify-between p-5 border-b border-border sticky top-0 bg-card">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-primary" />
            <h2 className="font-bold text-foreground">ເພີ່ມຜູ້ອາວຸໂສ</h2>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-muted flex items-center justify-center"
          >
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>
        <form onSubmit={submit} className="p-5 space-y-4">
          <div className="text-sm space-y-1">
            <span className="font-medium text-foreground">
              ຊື່ <span className="text-destructive">*</span>
            </span>
            <SearchableMemberSelect
              value={memberId}
              onChange={setMemberId}
              placeholder="ເລືອກສະມາຊິກ..."
            />
          </div>

          {member && (
            <div className="rounded-xl border border-border bg-muted/40 p-3 space-y-2">
              <div className="text-xs font-bold text-primary uppercase tracking-wider mb-1">
                ຂໍ້ມູນຈາກສະມາຊິກ
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="text-sm space-y-1">
                  <span className="text-xs text-muted-foreground">ເພດ</span>
                  <input
                    className={inputCls}
                    value={member.gender === "F" ? "ຍິງ" : "ຊາຍ"}
                    readOnly
                    disabled
                  />
                </label>
                <label className="text-sm space-y-1">
                  <span className="text-xs text-muted-foreground">ວັນເກີດ</span>
                  <input className={inputCls} value={member.birthdate || "-"} readOnly disabled />
                </label>
                <label className="text-sm space-y-1">
                  <span className="text-xs text-muted-foreground">Phaj</span>
                  <input className={inputCls} value={`Phaj ${member.gen}`} readOnly disabled />
                </label>
                <label className="text-sm space-y-1">
                  <span className="text-xs text-muted-foreground">ເບີໂທ</span>
                  <input className={inputCls} value={member.phone || "-"} readOnly disabled />
                </label>
                <label className="text-sm space-y-1 sm:col-span-2">
                  <span className="text-xs text-muted-foreground">ທີ່ຢູ່</span>
                  <input
                    className={inputCls}
                    value={
                      member.address ||
                      formatAddress({
                        village: member.village,
                        district: member.district,
                        province: member.province,
                      }) ||
                      "-"
                    }
                    readOnly
                    disabled
                  />
                </label>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-sm space-y-1 sm:col-span-2">
              <span className="font-medium text-foreground">
                ບົດບາດ <span className="text-destructive">*</span>
              </span>
              <CreatableCombobox
                className={inputCls}
                value={form.role}
                onChange={(v) => set("role", v)}
                options={ELDER_POSITIONS}
                placeholder="ເລືອກ ຫຼື ພິມບົດບາດ..."
              />
            </label>
            <label className="text-sm space-y-1 sm:col-span-2">
              <span className="font-medium text-foreground">ສະຖານະ</span>
              <select
                className={inputCls}
                value={form.status}
                onChange={(e) => set("status", e.target.value)}
              >
                <option value="living">ຍັງມີຊີວິດ</option>
                <option value="advisor">ທີ່ປຶກສາ</option>
                <option value="deceased">ລ່ວງລັບ</option>
              </select>
            </label>
          </div>
          <label className="text-sm space-y-1 block">
            <span className="font-medium text-foreground">
              ການປະກອບສ່ວນ <span className="text-muted-foreground text-xs">(ຄັ່ນດ້ວຍ ,)</span>
            </span>
            <input
              className={inputCls}
              value={form.contributions}
              onChange={(e) => set("contributions", e.target.value)}
            />
          </label>
          <label className="text-sm space-y-1 block">
            <span className="font-medium text-foreground">
              ກຽດຕິຍົດ <span className="text-muted-foreground text-xs">(ຄັ່ນດ້ວຍ ,)</span>
            </span>
            <input
              className={inputCls}
              value={form.honors}
              onChange={(e) => set("honors", e.target.value)}
            />
          </label>
          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-border bg-background text-foreground font-semibold text-sm hover:bg-muted transition-colors"
            >
              ຍົກເລີກ
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 transition-colors"
            >
              ບັນທຶກ
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────
