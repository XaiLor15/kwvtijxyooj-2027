// Part of the /elders page (split out of src/routes/elders.tsx).
import { useState } from "react";
import { Elder } from "./shared";
import { CreatableCombobox } from "@/components/creatable-combobox";
import { ELDER_POSITIONS } from "@/components/searchable-member-select";
import { MEMBERS } from "@/lib/members-data";
import { formatAddress } from "@/lib/utils";
import { Pencil, Save, X } from "lucide-react";

// ── Edit Elder Modal ─────────────────────────────────────────────────────────
export function EditElderModal({
  elder,
  onClose,
  onSave,
}: {
  elder: Elder;
  onClose: () => void;
  onSave: (patch: Partial<Elder>) => void;
}) {
  const [form, setForm] = useState({
    status: elder.status,
    role: elder.role ?? "",
    bio: elder.bio ?? "",
    phone: elder.phone ?? "",
    contributions: (elder.contributions ?? []).join("\n"),
    honors: (elder.honors ?? []).join(", "),
  });
  const linkedMember = MEMBERS.find((m) => m.id === elder.memberId);
  const memberAddress =
    linkedMember?.address ||
    formatAddress({
      village: linkedMember?.village ?? elder.village,
      district: linkedMember?.district ?? elder.district,
      province: linkedMember?.province ?? elder.province,
    }) ||
    "-";
  const set = (k: string, v: unknown) => setForm((f) => ({ ...f, [k]: v }));
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      status: form.status,
      role: form.role.trim(),
      bio: form.bio.trim(),
      // Address mirrors the linked member record — do not override here.
      village: linkedMember?.village ?? elder.village,
      district: linkedMember?.district ?? elder.district,
      province: linkedMember?.province ?? elder.province,
      address: memberAddress,
      phone: form.phone.trim(),
      contributions: form.contributions
        .split("\n")
        .map((s: string) => s.trim())
        .filter(Boolean),
      honors: form.honors
        .split(",")
        .map((s: string) => s.trim())
        .filter(Boolean),
    } as Partial<Elder>);
  };
  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-card border border-border rounded-2xl shadow-2xl"
      >
        <div className="flex items-center justify-between p-5 border-b border-border sticky top-0 bg-card z-10">
          <div className="flex items-center gap-2">
            <Pencil className="w-5 h-5 text-primary" />
            <h2 className="font-bold text-foreground">ແກ້ໄຂຜູ້ອາວຸໂສ: {elder.name}</h2>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-muted flex items-center justify-center"
          >
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>
        <form onSubmit={submit} className="p-5 space-y-4">
          <label className="block text-sm space-y-1">
            <span className="font-medium">ສະຖານະ</span>
            <select
              value={form.status}
              onChange={(e) => set("status", e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm"
            >
              <option value="living">ຍັງມີຊີວິດ</option>
              <option value="advisor">ທີ່ປຶກສາ</option>
              <option value="deceased">ລ່ວງລັບ</option>
            </select>
          </label>
          <label className="block text-sm space-y-1">
            <span className="font-medium">ບົດບາດ</span>
            <CreatableCombobox
              value={form.role}
              onChange={(v) => set("role", v)}
              options={ELDER_POSITIONS}
              placeholder="ເລືອກ ຫຼື ພິມບົດບາດ..."
              className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm"
            />
          </label>
          <div className="rounded-xl border border-border bg-muted/40 p-3 text-sm">
            <div className="text-xs text-muted-foreground mb-1">ທີ່ຢູ່ (ດຶງຈາກຂໍ້ມູນສະມາຊິກ)</div>
            <div className="font-medium text-foreground">{memberAddress}</div>
          </div>
          <label className="block text-sm space-y-1">
            <span className="font-medium">ເບີໂທ</span>
            <input
              value={form.phone}
              onChange={(e) => set("phone", e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm"
            />
          </label>

          <label className="block text-sm space-y-1">
            <span className="font-medium">ການປະກອບສ່ວນ (ບັນທັດລະຂໍ້)</span>
            <textarea
              value={form.contributions}
              onChange={(e) => set("contributions", e.target.value)}
              rows={3}
              className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm"
            />
          </label>
          <label className="block text-sm space-y-1">
            <span className="font-medium">ກຽດຕິຍົດ (ຂັ້ນດ້ວຍ ,)</span>
            <input
              value={form.honors}
              onChange={(e) => set("honors", e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm"
            />
          </label>
          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-border bg-background text-sm font-semibold hover:bg-muted"
            >
              ຍົກເລີກ
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              ບັນທຶກ
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
