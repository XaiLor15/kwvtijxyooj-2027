// Part of the /leadership page (split out of src/routes/leadership.tsx).
import { useState } from "react";
import { Leader, deriveInitials } from "./shared";
import { CreatableCombobox } from "@/components/creatable-combobox";
import { LEADER_POSITIONS } from "@/components/searchable-member-select";
import { uploadMedia, validateMedia } from "@/lib/storage";
import { Pencil, Upload, X } from "lucide-react";
import { toast } from "sonner";

// ── Edit Leader Modal ────────────────────────────────────────────────────────
export function EditLeaderModal({
  leader,
  onClose,
  onSave,
}: {
  leader: Leader;
  onClose: () => void;
  onSave: (patch: Partial<Leader>) => void;
}) {
  const [form, setForm] = useState({
    name: leader.name ?? "",
    position: leader.position ?? "",
    department: leader.department ?? "",
    status: leader.status,
    phone: leader.phone ?? "",
    email: leader.email ?? "",
    startYear: leader.startYear ?? "",
    endYear: leader.endYear ?? "",
    achievements: (leader.achievements ?? []).join("\n"),
    photo: leader.photo ?? "",
    displayOrder: leader.displayOrder ?? 0,
    active: leader.active !== false,
  });
  const set = (k: string, v: unknown) => setForm((f) => ({ ...f, [k]: v }));
  const onPhoto = async (file?: File | null) => {
    if (!file) return;
    // Stored in Supabase Storage; the row keeps only the public URL.
    const problem = validateMedia(file, "image");
    if (problem) {
      toast.error(problem);
      return;
    }
    try {
      set("photo", (await uploadMedia(file, "leadership")).url);
    } catch (err) {
      toast.error("ອັບໂຫຼດຮູບບໍ່ສຳເລັດ: " + (err instanceof Error ? err.message : ""));
    }
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      name: form.name.trim() || leader.name,
      position: form.position.trim(),
      department: form.department.trim(),
      status: form.status,
      phone: form.phone.trim(),
      email: form.email.trim(),
      photo: form.photo || null,
      displayOrder: Number(form.displayOrder) || 0,
      active: !!form.active,
      startYear: form.startYear,
      endYear: form.endYear || undefined,
      achievements: form.achievements
        .split("\n")
        .map((s: string) => s.trim())
        .filter(Boolean),
    } as Partial<Leader>);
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
            <h2 className="font-bold text-foreground">ແກ້ໄຂ: {leader.name}</h2>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-muted flex items-center justify-center"
          >
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>
        <form onSubmit={submit} className="p-5 space-y-3">
          <div className="flex items-center gap-3">
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-primary/10 flex items-center justify-center text-primary font-bold">
              {form.photo ? (
                <img src={form.photo} alt={form.name} className="h-full w-full object-cover" />
              ) : (
                deriveInitials(form.name || leader.name)
              )}
            </div>
            <div className="space-y-1">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted">
                <Upload className="h-3.5 w-3.5" /> ອັບໂຫຼດຮູບ
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    onPhoto(e.target.files?.[0]);
                    e.currentTarget.value = "";
                  }}
                />
              </label>
              {form.photo && (
                <button
                  type="button"
                  onClick={() => set("photo", "")}
                  className="ml-2 text-xs text-rose-600 hover:underline"
                >
                  ລຶບຮູບ
                </button>
              )}
            </div>
          </div>
          <label className="block text-sm space-y-1">
            <span className="font-medium">ຊື່-ນາມສະກຸນ</span>
            <input
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm"
            />
          </label>
          <label className="block text-sm space-y-1">
            <span className="font-medium">ຕຳແໜ່ງ</span>
            <CreatableCombobox
              value={form.position}
              onChange={(v) => set("position", v)}
              options={LEADER_POSITIONS}
              placeholder="ເລືອກ ຫຼື ພິມຕຳແໜ່ງ..."
              className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm space-y-1">
              <span className="font-medium">ລຳດັບການສະແດງ</span>
              <input
                type="number"
                value={form.displayOrder}
                onChange={(e) => set("displayOrder", e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm"
              />
            </label>
            <label className="flex items-center gap-2 pt-6 text-sm">
              <input
                type="checkbox"
                checked={!!form.active}
                onChange={(e) => set("active", e.target.checked)}
                className="h-4 w-4"
              />
              <span className="font-medium">ເຜີຍແຜ່ (Active)</span>
            </label>
          </div>
          <label className="block text-sm space-y-1">
            <span className="font-medium">ພາກສ່ວນ</span>
            <input
              value={form.department}
              onChange={(e) => set("department", e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm"
            />
          </label>
          <label className="block text-sm space-y-1">
            <span className="font-medium">ສະຖານະ</span>
            <select
              value={form.status}
              onChange={(e) => set("status", e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm"
            >
              <option value="active">ດຳລົງຕຳແໜ່ງ</option>
              <option value="advisor">ທີ່ປຶກສາ</option>
              <option value="former">ອະດີດ</option>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm space-y-1">
              <span className="font-medium">ປີເລີ່ມ</span>
              <input
                value={form.startYear}
                onChange={(e) => set("startYear", e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm"
              />
            </label>
            <label className="block text-sm space-y-1">
              <span className="font-medium">ປີສິ້ນສຸດ</span>
              <input
                value={form.endYear}
                onChange={(e) => set("endYear", e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm"
                placeholder="ປະຈຸບັນ"
              />
            </label>
          </div>
          <label className="block text-sm space-y-1">
            <span className="font-medium">ໂທລະສັບ</span>
            <input
              value={form.phone}
              onChange={(e) => set("phone", e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm"
            />
          </label>
          <label className="block text-sm space-y-1">
            <span className="font-medium">ອີເມລ</span>
            <input
              value={form.email}
              onChange={(e) => set("email", e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm"
            />
          </label>
          <label className="block text-sm space-y-1">
            <span className="font-medium">ຜົນສຳເລັດ (ບັນທັດລະຂໍ້)</span>
            <textarea
              value={form.achievements}
              onChange={(e) => set("achievements", e.target.value)}
              rows={3}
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
              className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold"
            >
              ບັນທຶກ
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
