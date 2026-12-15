// Add / edit member forms (incl. mother and spouse links).
import type { Gender, Member, MemberInput } from "@/lib/models";
import { useEffect, useState } from "react";
import { CreatableCombobox } from "@/components/creatable-combobox";
import {
  ELDER_POSITIONS,
  LEADER_POSITIONS,
  SearchableMemberSelect,
} from "@/components/searchable-member-select";
import { getMotherId } from "@/lib/members-data";
import { BRANCHES, ageFromBirthdate, formatAddress, parseAddress } from "@/lib/utils";
import { Pencil, Plus, X } from "lucide-react";
import { toast } from "sonner";

// ── Add Member Modal (consistent UI with elders / leadership) ────────────────
export interface MemberFormState {
  name: string;
  nickname: string;
  gender: Gender;
  birthdate: string;
  parent: number | null;
  mother: number | null;
  spouses: number[];
  category: string;
  position: string;
  branch: string;
  village: string;
  district: string;
  province: string;
  phone: string;
  status?: Member["status"];
  role?: string;
}
type SetField = <K extends keyof MemberFormState>(k: K, v: MemberFormState[K]) => void;

export const EMPTY_FORM: MemberFormState = {
  name: "",
  nickname: "",
  gender: "M",
  birthdate: "",
  parent: null, // member id of father (lineage)
  mother: null, // member id of mother (stored in member_relations)
  spouses: [], // member ids of spouses (stored both ways)
  category: "ສະມາຊິກ", // ສະມາຊິກ | ຄະນະນຳ | ຜູ້ອາວຸໂສ
  position: "", // dynamic position label
  branch: BRANCHES[0],
  village: "", // ບ້ານ (bare name, prefix added on save)
  district: "", // ເມືອງ
  province: "", // ແຂວງ
  phone: "",
};

export const INPUT_CLS =
  "w-full px-3 py-2 rounded-lg border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:bg-muted disabled:cursor-not-allowed";

// Mother + spouses fields shared by the add and edit forms.
export const FamilyLinkFields = ({
  form,
  set,
  allMembers,
  selfId = null,
}: {
  form: MemberFormState;
  set: SetField;
  allMembers: readonly Member[];
  selfId?: number | null;
}) => {
  const byId = new Map(allMembers.map((m) => [m.id, m]));
  const spouses = (form.spouses ?? [])
    .map((id) => byId.get(id))
    .filter((m): m is Member => m !== undefined);
  return (
    <>
      <div className="text-sm space-y-1 sm:col-span-2">
        <span className="font-medium text-foreground">ແມ່</span>
        <SearchableMemberSelect
          value={form.mother}
          onChange={(id) => set("mother", id)}
          members={allMembers.filter((m) => m.gender === "F" && m.id !== selfId)}
          placeholder="ເລືອກແມ່..."
          allowNone
        />
      </div>
      <div className="text-sm space-y-1 sm:col-span-2">
        <span className="font-medium text-foreground">ຄູ່ສົມລົດ</span>
        {spouses.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {spouses.map((m) => (
              <span
                key={m.id}
                className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs"
              >
                {m.name}
                <button
                  type="button"
                  aria-label={`ເອົາ ${m.name} ອອກ`}
                  onClick={() =>
                    set(
                      "spouses",
                      form.spouses.filter((x) => x !== m.id),
                    )
                  }
                  className="text-muted-foreground hover:text-rose-600"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}
        <SearchableMemberSelect
          value={null}
          onChange={(id) => {
            if (id) set("spouses", [...new Set([...(form.spouses ?? []), id])]);
          }}
          members={allMembers.filter((m) => m.id !== selfId)}
          excludeIds={form.spouses ?? []}
          placeholder="ເພີ່ມຄູ່ສົມລົດ..."
        />
      </div>
    </>
  );
};

export const AddMemberModal = ({
  open,
  onOpenChange,
  allMembers,
  onAdd,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  allMembers: readonly Member[];
  onAdd: (m: MemberInput) => Promise<Member | null>;
}) => {
  const [form, setForm] = useState<MemberFormState>(EMPTY_FORM);
  const set: SetField = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  // Auto-calculate generation from selected father
  const father = form.parent ? allMembers.find((m) => m.id === Number(form.parent)) : null;
  const computedGen = father ? Number(father.gen) + 1 : 1;

  const positionOptions =
    form.category === "ຄະນະນຳ"
      ? LEADER_POSITIONS
      : form.category === "ຜູ້ອາວຸໂສ"
        ? ELDER_POSITIONS
        : [];

  const close = () => {
    setForm(EMPTY_FORM);
    onOpenChange(false);
  };

  const [saving, setSaving] = useState(false);
  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault?.();
    if (saving) return;
    if (!form.name.trim()) {
      toast.error("ກະລຸນາປ້ອນຊື່ສະມາຊິກ");
      return;
    }
    const newId = Math.max(0, ...allMembers.map((m) => m.id)) + 1;
    const role = form.category === "ສະມາຊິກ" ? "ສະມາຊິກ" : form.position || form.category;
    const member = {
      id: newId,
      name: form.name.trim(),
      nickname: form.nickname.trim(),
      gender: form.gender,
      birthdate: form.birthdate || undefined,
      age: ageFromBirthdate(form.birthdate) ?? 0,
      gen: computedGen,
      role,
      category: form.category,
      position: form.position || undefined,
      branch: form.branch,
      village: form.village.trim() || "-",
      district: form.district.trim() || "-",
      province: form.province.trim() || "-",
      address: formatAddress({
        village: form.village,
        district: form.district,
        province: form.province,
      }),
      status: "alive" as const,
      phone: form.phone.trim() || "-",
      photo: null,
      parent: form.parent ? Number(form.parent) : undefined,
      mother: form.mother ? Number(form.mother) : null,
      spouses: form.spouses ?? [],
    };
    setSaving(true);
    const saved = await onAdd(member);
    setSaving(false);
    if (!saved) return; // the store already showed the error
    toast.success(`ເພີ່ມ "${member.name}" ສຳເລັດແລ້ວ`);
    close();
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={close}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-card border border-border rounded-2xl shadow-2xl"
      >
        <div className="flex items-center justify-between p-5 border-b border-border sticky top-0 bg-card z-10">
          <div className="flex items-center gap-2">
            <Plus className="w-5 h-5 text-primary" />
            <h2 className="font-bold text-foreground">ເພີ່ມສະມາຊິກໃໝ່</h2>
          </div>
          <button
            onClick={close}
            className="w-8 h-8 rounded-lg hover:bg-muted flex items-center justify-center"
          >
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-sm space-y-1 sm:col-span-2">
              <span className="font-medium text-foreground">
                ຊື່ <span className="text-destructive">*</span>
              </span>
              <input
                className={INPUT_CLS}
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
                placeholder="ທ້າວ/ນາງ ..."
              />
            </label>

            <label className="text-sm space-y-1">
              <span className="font-medium text-foreground">ເພດ</span>
              <select
                className={INPUT_CLS}
                value={form.gender}
                onChange={(e) => set("gender", e.target.value as Gender)}
              >
                <option value="M">ຊາຍ</option>
                <option value="F">ຍິງ</option>
              </select>
            </label>

            <label className="text-sm space-y-1">
              <span className="font-medium text-foreground">ວັນເດືອນປີເກີດ</span>
              <input
                type="date"
                className={INPUT_CLS}
                value={form.birthdate}
                onChange={(e) => set("birthdate", e.target.value)}
              />
            </label>

            <div className="text-sm space-y-1 sm:col-span-2">
              <span className="font-medium text-foreground">ພໍ່</span>
              <SearchableMemberSelect
                value={form.parent}
                onChange={(id) => set("parent", id)}
                members={allMembers}
                placeholder="ເລືອກພໍ່ຈາກລາຍຊື່ສະມາຊິກ..."
                allowNone
              />
              {father ? (
                <p className="text-xs text-primary">
                  {(() => {
                    const n = allMembers.filter((m) => m.parent === father.id).length + 1;
                    return `ຈະເປັນລູກຜູ້ທີ ${n} ຂອງ ${father.name}${n > 1 ? " (ຜູ້ຫຼ້າ — ເພີ່ມກ່ອນ = ເປັນອ້າຍ/ເອື້ອຍ)" : " (ກົກ)"}`;
                  })()}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  ຖ້າບໍ່ເລືອກພໍ່ ລະບົບກຳນົດ Phaj = 1 ໂດຍອັດຕະໂນມັດ
                </p>
              )}
            </div>
            <FamilyLinkFields form={form} set={set} allMembers={allMembers} />

            <label className="text-sm space-y-1">
              <span className="font-medium text-foreground">
                Phaj <span className="text-xs text-muted-foreground">(ຄຳນວນອັດຕະໂນມັດ)</span>
              </span>
              <input className={INPUT_CLS} value={`Phaj ${computedGen}`} readOnly disabled />
            </label>

            <label className="text-sm space-y-1">
              <span className="font-medium text-foreground">ກຸ່ມ (Pawg)</span>
              <select
                className={INPUT_CLS}
                value={form.branch}
                onChange={(e) => set("branch", e.target.value)}
              >
                {BRANCHES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm space-y-1">
              <span className="font-medium text-foreground">ຕຳແໜ່ງ</span>
              <select
                className={INPUT_CLS}
                value={form.category}
                onChange={(e) => {
                  set("category", e.target.value);
                  set("position", "");
                }}
              >
                <option value="ສະມາຊິກ">ສະມາຊິກ (ບໍ່ມີຕຳແໜ່ງ)</option>
                <option value="ຄະນະນຳ">ຄະນະນຳ</option>
                <option value="ຜູ້ອາວຸໂສ">ຜູ້ອາວຸໂສ</option>
              </select>
            </label>

            {positionOptions.length > 0 && (
              <label className="text-sm space-y-1">
                <span className="font-medium text-foreground">ຕຳແໜ່ງ {form.category}</span>
                <CreatableCombobox
                  className={INPUT_CLS}
                  value={form.position}
                  onChange={(v) => set("position", v)}
                  options={positionOptions}
                  placeholder="ເລືອກ ຫຼື ພິມຕຳແໜ່ງ..."
                />
              </label>
            )}

            <div className="text-sm space-y-1 sm:col-span-2">
              <span className="font-medium text-foreground">ທີ່ຢູ່</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  className={INPUT_CLS}
                  value={form.village}
                  onChange={(e) => set("village", e.target.value)}
                  placeholder="ບ້ານ (ເຊັ່ນ: ໂນນສະຫວ່າງ)"
                />
                <input
                  className={INPUT_CLS}
                  value={form.district}
                  onChange={(e) => set("district", e.target.value)}
                  placeholder="ເມືອງ (ເຊັ່ນ: ໄຊເສດຖາ)"
                />
                <input
                  className={INPUT_CLS}
                  value={form.province}
                  onChange={(e) => set("province", e.target.value)}
                  placeholder="ແຂວງ (ເຊັ່ນ: ນະຄອນຫຼວງວຽງຈັນ)"
                />
              </div>
              <p className="text-xs text-muted-foreground">
                ປ້ອນແຕ່ຊື່ — ລະບົບຈະເພີ່ມຄຳວ່າ "ບ້ານ", "ເມືອງ", "ແຂວງ" ໃຫ້ອັດຕະໂນມັດ
              </p>
            </div>
            <label className="text-sm space-y-1 sm:col-span-2">
              <span className="font-medium text-foreground">ເບີໂທ</span>
              <input
                className={INPUT_CLS}
                value={form.phone}
                onChange={(e) => set("phone", e.target.value)}
                placeholder="020-..."
              />
            </label>
          </div>

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={close}
              className="flex-1 py-2.5 rounded-xl border border-border bg-background text-foreground font-semibold text-sm hover:bg-muted transition-colors"
            >
              ຍົກເລີກ
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 transition-colors inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> ບັນທຶກ
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ── Edit Member Modal ────────────────────────────────────────────────────────
export function EditMemberModal({
  open,
  onOpenChange,
  member,
  allMembers,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  member: Member | null;
  allMembers: readonly Member[];
  onSave: (patch: MemberInput) => void | Promise<void>;
}) {
  const [form, setForm] = useState<MemberFormState | null>(null);
  useEffect(() => {
    if (member) {
      // Prefer explicit village/district/province; fall back to parsing legacy address.
      const hasParts = member.village || member.district || member.province;
      const parsed = hasParts
        ? {
            village: member.village && member.village !== "-" ? member.village : "",
            district: member.district && member.district !== "-" ? member.district : "",
            province: member.province && member.province !== "-" ? member.province : "",
          }
        : parseAddress(member.address);
      setForm({
        name: member.name ?? "",
        nickname: member.nickname ?? "",
        gender: member.gender ?? "M",
        birthdate: member.birthdate ?? "",
        parent: member.parent ?? null,
        mother: getMotherId(member),
        spouses: member.spouse ?? [],
        category: member.category ?? "ສະມາຊິກ",
        position: member.position ?? "",
        branch: member.branch ?? BRANCHES[0],
        village: parsed.village,
        district: parsed.district,
        province: parsed.province,
        phone: member.phone === "-" ? "" : (member.phone ?? ""),
        status: member.status ?? "alive",
        role: member.role ?? "",
      });
    }
  }, [member]);
  if (!open || !form || !member) return null;
  const set: SetField = (k, v) => setForm((f) => (f ? { ...f, [k]: v } : f));
  const father = form.parent ? allMembers.find((m) => m.id === Number(form.parent)) : null;
  const computedGen = father ? Number(father.gen) + 1 : (member?.gen ?? 1);
  const positionOptions =
    form.category === "ຄະນະນຳ"
      ? LEADER_POSITIONS
      : form.category === "ຜູ້ອາວຸໂສ"
        ? ELDER_POSITIONS
        : [];
  const close = () => onOpenChange(false);
  const submit = (e?: React.FormEvent) => {
    e?.preventDefault?.();
    if (!form.name.trim()) {
      toast.error("ກະລຸນາປ້ອນຊື່");
      return;
    }
    const role = form.category === "ສະມາຊິກ" ? "ສະມາຊິກ" : form.position || form.category;
    onSave({
      ...form,
      name: form.name.trim(),
      nickname: form.nickname.trim(),
      role,
      gen: computedGen,
      age: ageFromBirthdate(form.birthdate) ?? member.age,
      parent: form.parent ? Number(form.parent) : undefined,
      village: form.village.trim() || "-",
      district: form.district.trim() || "-",
      province: form.province.trim() || "-",
      address: formatAddress({
        village: form.village,
        district: form.district,
        province: form.province,
      }),
      phone: form.phone.trim() || "-",
    });
  };
  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={close}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-card border border-border rounded-2xl shadow-2xl"
      >
        <div className="flex items-center justify-between p-5 border-b border-border sticky top-0 bg-card z-10">
          <div className="flex items-center gap-2">
            <Pencil className="w-5 h-5 text-primary" />
            <h2 className="font-bold text-foreground">ແກ້ໄຂສະມາຊິກ</h2>
          </div>
          <button
            onClick={close}
            className="w-8 h-8 rounded-lg hover:bg-muted flex items-center justify-center"
          >
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>
        <form onSubmit={submit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-sm space-y-1 sm:col-span-2">
              <span className="font-medium text-foreground">
                ຊື່ <span className="text-destructive">*</span>
              </span>
              <input
                className={INPUT_CLS}
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
              />
            </label>
            <label className="text-sm space-y-1">
              <span className="font-medium text-foreground">ຊື່ຫຼີ້ນ</span>
              <input
                className={INPUT_CLS}
                value={form.nickname}
                onChange={(e) => set("nickname", e.target.value)}
              />
            </label>
            <label className="text-sm space-y-1">
              <span className="font-medium text-foreground">ເພດ</span>
              <select
                className={INPUT_CLS}
                value={form.gender}
                onChange={(e) => set("gender", e.target.value as Gender)}
              >
                <option value="M">ຊາຍ</option>
                <option value="F">ຍິງ</option>
              </select>
            </label>
            <label className="text-sm space-y-1">
              <span className="font-medium text-foreground">ວັນເດືອນປີເກີດ</span>
              <input
                type="date"
                className={INPUT_CLS}
                value={form.birthdate}
                onChange={(e) => set("birthdate", e.target.value)}
              />
            </label>
            <label className="text-sm space-y-1">
              <span className="font-medium text-foreground">ສະຖານະ</span>
              <select
                className={INPUT_CLS}
                value={form.status}
                onChange={(e) => set("status", e.target.value as Member["status"])}
              >
                <option value="alive">ມີຊີວິດ</option>
                <option value="deceased">ເສຍຊີວິດ</option>
              </select>
            </label>
            <div className="text-sm space-y-1 sm:col-span-2">
              <span className="font-medium text-foreground">ພໍ່</span>
              <SearchableMemberSelect
                value={form.parent}
                onChange={(id) => set("parent", id)}
                members={allMembers.filter((m) => m.id !== member.id)}
                placeholder="ເລືອກພໍ່..."
                allowNone
              />
            </div>
            <FamilyLinkFields form={form} set={set} allMembers={allMembers} selfId={member.id} />
            <label className="text-sm space-y-1">
              <span className="font-medium text-foreground">Phaj</span>
              <input className={INPUT_CLS} value={`Phaj ${computedGen}`} readOnly disabled />
            </label>
            <label className="text-sm space-y-1">
              <span className="font-medium text-foreground">ກຸ່ມ</span>
              <select
                className={INPUT_CLS}
                value={form.branch}
                onChange={(e) => set("branch", e.target.value)}
              >
                {BRANCHES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm space-y-1">
              <span className="font-medium text-foreground">ປະເພດ</span>
              <select
                className={INPUT_CLS}
                value={form.category}
                onChange={(e) => {
                  set("category", e.target.value);
                  set("position", "");
                }}
              >
                <option value="ສະມາຊິກ">ສະມາຊິກ</option>
                <option value="ຄະນະນຳ">ຄະນະນຳ</option>
                <option value="ຜູ້ອາວຸໂສ">ຜູ້ອາວຸໂສ</option>
              </select>
            </label>
            {positionOptions.length > 0 && (
              <label className="text-sm space-y-1">
                <span className="font-medium text-foreground">ຕຳແໜ່ງ</span>
                <CreatableCombobox
                  className={INPUT_CLS}
                  value={form.position}
                  onChange={(v) => set("position", v)}
                  options={positionOptions}
                  placeholder="ເລືອກ ຫຼື ພິມຕຳແໜ່ງ..."
                />
              </label>
            )}
            <div className="text-sm space-y-1 sm:col-span-2">
              <span className="font-medium text-foreground">ທີ່ຢູ່</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  className={INPUT_CLS}
                  value={form.village}
                  onChange={(e) => set("village", e.target.value)}
                  placeholder="ບ້ານ"
                />
                <input
                  className={INPUT_CLS}
                  value={form.district}
                  onChange={(e) => set("district", e.target.value)}
                  placeholder="ເມືອງ"
                />
                <input
                  className={INPUT_CLS}
                  value={form.province}
                  onChange={(e) => set("province", e.target.value)}
                  placeholder="ແຂວງ"
                />
              </div>
              <p className="text-xs text-muted-foreground">
                ປ້ອນແຕ່ຊື່ — ລະບົບຈະເພີ່ມຄຳວ່າ "ບ້ານ", "ເມືອງ", "ແຂວງ" ໃຫ້ອັດຕະໂນມັດ
              </p>
            </div>
            <label className="text-sm space-y-1 sm:col-span-2">
              <span className="font-medium text-foreground">ເບີໂທ</span>
              <input
                className={INPUT_CLS}
                value={form.phone}
                onChange={(e) => set("phone", e.target.value)}
              />
            </label>
          </div>
          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={close}
              className="flex-1 py-2.5 rounded-xl border border-border bg-background text-foreground font-semibold text-sm hover:bg-muted transition-colors"
            >
              ຍົກເລີກ
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 transition-colors inline-flex items-center justify-center gap-1.5"
            >
              <Pencil className="w-4 h-4" /> ບັນທຶກ
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
