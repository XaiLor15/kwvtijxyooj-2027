// Part of the /leadership page (split out of src/routes/leadership.tsx).
import { useState } from "react";
import { Leader, NewLeader, PALETTE, deriveInitials } from "./shared";
import { CreatableCombobox } from "@/components/creatable-combobox";
import { LEADER_POSITIONS, SearchableMemberSelect } from "@/components/searchable-member-select";
import { MEMBERS } from "@/lib/members-data";
import { uploadMedia, validateMedia } from "@/lib/storage";
import { Upload, UserPlus, X } from "lucide-react";
import { toast } from "sonner";

export function AddLeaderModal({
  onClose,
  onAdd,
}: {
  onClose: () => void;
  onAdd: (l: NewLeader) => Promise<unknown>;
}) {
  const [memberId, setMemberId] = useState<number | null>(null);
  const member = memberId ? MEMBERS.find((m) => m.id === memberId) : null;
  const [form, setForm] = useState({
    position: "",
    department: "ຄະນະກຳມະການໃຫຍ່",
    status: "active" as Leader["status"],
    startDate: new Date().toISOString().slice(0, 10),
    email: "",
    achievements: "",
    photo: "",
    displayOrder: "",
    active: true,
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

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!member) {
      toast.error("ກະລຸນາເລືອກສະມາຊິກ");
      return;
    }
    if (!form.position.trim()) {
      toast.error("ກະລຸນາປ້ອນຕຳແໜ່ງ");
      return;
    }
    const leader: NewLeader = {
      memberId: member.id,
      name: member.name,
      position: form.position.trim(),
      department: form.department.trim(),
      personType: "leadership",
      generation: `Phaj ${member.gen}`,
      branch: member.branch,
      lineage: member.branch,
      status: form.status,
      startYear: form.startDate ? new Date(form.startDate).getFullYear() : new Date().getFullYear(),
      phone: member.phone && member.phone !== "-" ? member.phone : "-",
      email: form.email.trim() || "-",
      achievements: form.achievements
        .split(",")
        .map((a) => a.trim())
        .filter(Boolean),
      photo: form.photo || null,
      active: !!form.active,
      ...(form.displayOrder !== "" ? { displayOrder: Number(form.displayOrder) || 0 } : {}),
      initials: deriveInitials(member.name),
      color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
    };
    if (!(await onAdd(leader))) return; // the store already showed the error
    toast.success("ເພີ່ມຄະນະນຳສຳເລັດ");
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
            <h2 className="font-bold text-foreground">ເພີ່ມຄະນະນຳ</h2>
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
              <div className="grid grid-cols-2 gap-2">
                <label className="text-sm space-y-1">
                  <span className="text-xs text-muted-foreground">Phaj</span>
                  <input className={inputCls} value={`Phaj ${member.gen}`} readOnly disabled />
                </label>
                <label className="text-sm space-y-1">
                  <span className="text-xs text-muted-foreground">ເບີໂທ</span>
                  <input className={inputCls} value={member.phone || "-"} readOnly disabled />
                </label>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-sm space-y-1 sm:col-span-2">
              <span className="font-medium text-foreground">
                ຕຳແໜ່ງ <span className="text-destructive">*</span>
              </span>
              <CreatableCombobox
                className={inputCls}
                value={form.position}
                onChange={(v) => set("position", v)}
                options={LEADER_POSITIONS}
                placeholder="ເລືອກ ຫຼື ພິມຕຳແໜ່ງ..."
              />
            </label>
            <label className="text-sm space-y-1">
              <span className="font-medium text-foreground">ພາກສ່ວນ</span>
              <input
                className={inputCls}
                value={form.department}
                onChange={(e) => set("department", e.target.value)}
              />
            </label>
            <label className="text-sm space-y-1">
              <span className="font-medium text-foreground">ສະຖານະ</span>
              <select
                className={inputCls}
                value={form.status}
                onChange={(e) => set("status", e.target.value)}
              >
                <option value="active">ກຳລັງດຳລົງຕຳແໜ່ງ</option>
                <option value="advisor">ທີ່ປຶກສາ</option>
                <option value="former">ອະດີດ</option>
              </select>
            </label>
            <label className="text-sm space-y-1">
              <span className="font-medium text-foreground">ເລີ່ມວັນທີ</span>
              <input
                type="date"
                className={inputCls}
                value={form.startDate}
                onChange={(e) => set("startDate", e.target.value)}
              />
            </label>
            <label className="text-sm space-y-1">
              <span className="font-medium text-foreground">ລຳດັບການສະແດງ</span>
              <input
                type="number"
                className={inputCls}
                value={form.displayOrder}
                onChange={(e) => set("displayOrder", e.target.value)}
                placeholder="ອັດຕະໂນມັດ"
              />
            </label>
            <label className="flex items-center gap-2 text-sm sm:pt-6">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => set("active", e.target.checked)}
                className="h-4 w-4"
              />
              <span className="font-medium text-foreground">ເຜີຍແຜ່ (Active)</span>
            </label>
            <div className="text-sm space-y-1 sm:col-span-2">
              <span className="font-medium text-foreground">ຮູບພາບ</span>
              <div className="flex items-center gap-3">
                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-primary/10 flex items-center justify-center text-primary text-sm font-bold">
                  {form.photo ? (
                    <img src={form.photo} alt="preview" className="h-full w-full object-cover" />
                  ) : (
                    deriveInitials(member?.name || "?")
                  )}
                </div>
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
                    className="text-xs text-rose-600 hover:underline"
                  >
                    ລຶບຮູບ
                  </button>
                )}
              </div>
            </div>
            <label className="text-sm space-y-1 sm:col-span-2">
              <span className="font-medium text-foreground">ອີເມລ</span>
              <input
                className={inputCls}
                value={form.email}
                onChange={(e) => set("email", e.target.value)}
                placeholder="name@clan.la"
              />
            </label>
          </div>
          <label className="text-sm space-y-1 block">
            <span className="font-medium text-foreground">
              ຜົນສຳເລັດ <span className="text-muted-foreground text-xs">(ຄັ່ນດ້ວຍ ,)</span>
            </span>
            <input
              className={inputCls}
              value={form.achievements}
              onChange={(e) => set("achievements", e.target.value)}
              placeholder="ສ້າງກອງທຶນ, ຈັດງານ..."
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
